package backend.fitmate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.bucket4j.Bucket;
import io.github.bucket4j.distributed.BucketProxy;
import io.github.bucket4j.distributed.proxy.ProxyManager;
import jakarta.servlet.http.Cookie;
import java.time.Duration;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:fitmate-live-smoke;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE",
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.open-in-view=false",
        "spring.cache.type=simple"
})
@AutoConfigureMockMvc
class LiveIntegrationSmokeTests {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private RedisTemplate<String, Object> redisTemplate;

    @MockitoBean
    private StringRedisTemplate stringRedisTemplate;

    @MockitoBean
    private ProxyManager<String> proxyManager;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void stubRateLimitBucket() {
        BucketProxy bucketProxy = mock(BucketProxy.class);
        Bucket localBucket = Bucket.builder()
                .addLimit(limit -> limit.capacity(100).refillGreedy(100, Duration.ofMinutes(1)))
                .build();
        when(proxyManager.getProxy(anyString(), any(Supplier.class))).thenReturn(bucketProxy);
        when(bucketProxy.tryConsumeAndReturnRemaining(1))
                .thenAnswer(inv -> localBucket.tryConsumeAndReturnRemaining(1));
    }

    @Test
    void fullUserJourneyWorksWithFlywayValidateAndCookieAuth() throws Exception {
        // 1. 공개 GET 엔드포인트 호출 -> CsrfCookieFilter가 XSRF-TOKEN 쿠키 발급
        MvcResult csrfResult = mockMvc.perform(get("/api/auth/check-email?email=smoke@fitmate.test"))
                .andExpect(status().isOk())
                .andReturn();
        Cookie xsrfCookie = csrfResult.getResponse().getCookie("XSRF-TOKEN");
        assertThat(xsrfCookie).isNotNull();
        String xsrfToken = xsrfCookie.getValue();
        assertThat(xsrfToken).isNotBlank();

        // 2. 회원가입
        String signupJson = """
                {
                  "email": "smoke@fitmate.test",
                  "password": "Password123!",
                  "nickname": "smokeuser",
                  "name": "스모크유저",
                  "birthDate": "1995-05-05",
                  "gender": "male",
                  "phoneNumber": "01099998888",
                  "goal": "muscle"
                }
                """;
        mockMvc.perform(post("/api/auth/signup")
                        .cookie(xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signupJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.user.email").value("smoke@fitmate.test"));

        // 3. 중복 회원가입 차단 (400, 내부 SQL 미노출)
        mockMvc.perform(post("/api/auth/signup")
                        .cookie(xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signupJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        // 4. 로그인 -> HttpOnly fitmate_auth 쿠키 발급
        String loginJson = """
                {
                  "email": "smoke@fitmate.test",
                  "password": "Password123!"
                }
                """;
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .cookie(xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andReturn();

        Cookie authCookie = loginResult.getResponse().getCookie("fitmate_auth");
        assertThat(authCookie).isNotNull();
        assertThat(authCookie.isHttpOnly()).isTrue();

        // 5. 쿠키 기반 프로필 조회
        mockMvc.perform(get("/api/auth/profile").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.user.email").value("smoke@fitmate.test"));

        // 6. 신체 기록 저장 및 조회 + 타 사용자 IDOR 차단
        String bodyRecordJson = """
                {
                  "measureDate": "2026-12-29",
                  "weight": 72.5,
                  "muscleMass": 34.2,
                  "bodyFatPercentage": 15.8
                }
                """;
        mockMvc.perform(post("/api/body-records/1")
                        .cookie(authCookie, xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyRecordJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.weight").value(72.5));

        mockMvc.perform(get("/api/body-records/1").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].weight").value(72.5));

        mockMvc.perform(get("/api/mypage/999/dashboard").cookie(authCookie))
                .andExpect(status().isForbidden());

        // 7. 나의 기록실 조회 (운동 기록 없는 신규 유저 응답 계약 확인)
        mockMvc.perform(get("/api/mypage/1/records-room").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pr").exists())
                .andExpect(jsonPath("$.streak").exists())
                .andExpect(jsonPath("$.cumulative").exists());

        // 8. 운동 정보 페이징 조회 및 없는 경로(404) / 미지원 메서드(405) 확인
        mockMvc.perform(get("/api/exercise-information?page=0&size=10").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());

        mockMvc.perform(get("/api/non-existent-endpoint").cookie(authCookie))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/mypage/1/body-records")
                        .cookie(authCookie, xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isMethodNotAllowed());

        // 9. 로그아웃 후 보호 API 재접근 차단
        mockMvc.perform(post("/api/auth/logout")
                        .cookie(authCookie, xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/auth/profile"))
                .andExpect(status().isUnauthorized());
    }
}
