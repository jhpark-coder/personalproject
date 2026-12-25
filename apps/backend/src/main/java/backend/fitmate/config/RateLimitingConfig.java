package backend.fitmate.config;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.github.bucket4j.distributed.proxy.ProxyManager;
import io.lettuce.core.RedisClient;
import io.lettuce.core.RedisURI;
import io.lettuce.core.api.StatefulRedisConnection;
import io.lettuce.core.codec.RedisCodec;
import jakarta.annotation.PreDestroy;

@Configuration
@ConditionalOnProperty(name = "spring.data.redis.host")
public class RateLimitingConfig {

    @Value("${spring.data.redis.host:localhost}")
    private String redisHost;

    @Value("${spring.data.redis.port:6379}")
    private int redisPort;

    @Value("${spring.data.redis.password:}")
    private String redisPassword;

    private RedisClient redisClient;
    private StatefulRedisConnection<String, byte[]> connection;

    @Bean
    public ProxyManager<String> proxyManager() {
        RedisURI.Builder uriBuilder = RedisURI.builder()
                .withHost(redisHost)
                .withPort(redisPort);
        if (redisPassword != null && !redisPassword.isEmpty()) {
            uriBuilder.withPassword(redisPassword.toCharArray());
        }

        this.redisClient = RedisClient.create(uriBuilder.build());

        RedisCodec<String, byte[]> codec = new RedisCodec<String, byte[]>() {
            @Override
            public String decodeKey(ByteBuffer bytes) {
                byte[] result = new byte[bytes.remaining()];
                bytes.get(result);
                return new String(result, StandardCharsets.UTF_8);
            }

            @Override
            public byte[] decodeValue(ByteBuffer bytes) {
                byte[] result = new byte[bytes.remaining()];
                bytes.get(result);
                return result;
            }

            @Override
            public ByteBuffer encodeKey(String key) {
                return ByteBuffer.wrap(key.getBytes(StandardCharsets.UTF_8));
            }

            @Override
            public ByteBuffer encodeValue(byte[] value) {
                return ByteBuffer.wrap(value);
            }
        };

        this.connection = this.redisClient.connect(codec);
        return io.github.bucket4j.redis.lettuce.Bucket4jLettuce.casBasedBuilder(this.connection)
                .build();
    }

    @PreDestroy
    public void cleanup() {
        if (this.connection != null) {
            this.connection.close();
        }
        if (this.redisClient != null) {
            this.redisClient.shutdown();
        }
    }
}