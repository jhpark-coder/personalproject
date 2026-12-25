package backend.fitmate;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientService;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import io.github.bucket4j.distributed.proxy.ProxyManager;

@SpringBootTest
class FitmateApplicationTests {

	@MockitoBean
	private RedisTemplate<String, Object> redisTemplate;

	@MockitoBean
	private StringRedisTemplate stringRedisTemplate;

	@MockitoBean
	private OAuth2AuthorizedClientService authorizedClientService;

	@MockitoBean
	private ClientRegistrationRepository clientRegistrationRepository;

	@MockitoBean
	private ProxyManager<String> proxyManager;

	@Test
	void contextLoads() {
	}

}
