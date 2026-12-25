package backend.fitmate.config;

import java.nio.charset.StandardCharsets;
import java.util.Date;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.stereotype.Component;

import backend.fitmate.user.repository.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class JwtTokenProvider {
    private final UserDetailsService userDetailsService;
    private final UserRepository userRepository;

    @Value("${jwt.secret}")
    private String secretKey;

    @Value("${jwt.expiration:1800000}")
    private long tokenValidTime;

    private long refreshTokenValidTime = 24 * 60 * 60 * 1000L; // 리프레시 토큰 유효시간 24시간

    private SecretKey getSigningKey() {
        if (secretKey == null || secretKey.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("JWT secret must be at least 32 bytes long");
        }
        return Keys.hmacShaKeyFor(secretKey.getBytes(StandardCharsets.UTF_8));
    }

    private SignatureAlgorithm getSignatureAlgorithm() {
        byte[] keyBytes = secretKey.getBytes(StandardCharsets.UTF_8);
        return keyBytes.length >= 64 ? SignatureAlgorithm.HS512 : SignatureAlgorithm.HS256;
    }

    public String createToken(Long userId, String email, String name, String provider, String oauthId, String picture, String role) {
        Claims claims = Jwts.claims().setSubject(String.valueOf(userId));
        claims.put("email", email);
        claims.put("name", name);
        claims.put("provider", provider);
        claims.put("oauthId", oauthId);
        claims.put("picture", picture);
        claims.put("role", role);
        claims.put("tokenType", "access");
        Date now = new Date();
        return Jwts.builder()
                .setClaims(claims)
                .setIssuedAt(now)
                .setExpiration(new Date(now.getTime() + tokenValidTime))
                .signWith(getSigningKey(), getSignatureAlgorithm())
                .compact();
    }

    public String createRefreshToken(Long userId) {
        Date now = new Date();
        return Jwts.builder()
                .setSubject(String.valueOf(userId))
                .claim("tokenType", "refresh")
                .setIssuedAt(now)
                .setExpiration(new Date(now.getTime() + refreshTokenValidTime))
                .signWith(getSigningKey(), getSignatureAlgorithm())
                .compact();
    }

    public Claims getClaimsFromToken(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(getSigningKey())
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    public Authentication getAuthentication(String token) {
        UserDetails userDetails = userDetailsService.loadUserByUsername(this.getUserIdFromToken(token));
        return new UsernamePasswordAuthenticationToken(userDetails, "", userDetails.getAuthorities());
    }

    public String getUserIdFromToken(String token) {
        return getClaimsFromToken(token).getSubject();
    }

    public String getEmailFromToken(String token) {
        Claims claims = getClaimsFromToken(token);
        return claims.get("email", String.class);
    }

    public String getNameFromToken(String token) {
        Claims claims = getClaimsFromToken(token);
        return claims.get("name", String.class);
    }

    public String getProviderFromToken(String token) {
        Claims claims = getClaimsFromToken(token);
        return claims.get("provider", String.class);
    }

    public String getOAuthIdFromToken(String token) {
        Claims claims = getClaimsFromToken(token);
        return claims.get("oauthId", String.class);
    }

    public String getPictureFromToken(String token) {
        Claims claims = getClaimsFromToken(token);
        return claims.get("picture", String.class);
    }

    public String getRoleFromToken(String token) {
        Claims claims = getClaimsFromToken(token);
        return claims.get("role", String.class);
    }

    /**
     * 캘린더 연동 전용 임시 토큰을 생성합니다.
     */
    public String generateCalendarToken(String userId, String email, String name, String provider, String oauthId, String picture) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + 300000); // 5분

        return Jwts.builder()
                .setSubject(userId)
                .claim("email", email)
                .claim("name", name)
                .claim("provider", provider)
                .claim("oauthId", oauthId)
                .claim("picture", picture)
                .claim("calendarOnly", true)
                .claim("tokenType", "calendar")
                .setIssuedAt(now)
                .setExpiration(expiryDate)
                .signWith(getSigningKey(), getSignatureAlgorithm())
                .compact();
    }

    public boolean isAccessToken(String token) {
        try {
            Claims claims = getClaimsFromToken(token);
            Boolean calendarOnly = claims.get("calendarOnly", Boolean.class);
            if (Boolean.TRUE.equals(calendarOnly)) {
                return false;
            }
            String tokenType = claims.get("tokenType", String.class);
            return tokenType == null || "access".equals(tokenType);
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * 토큰이 캘린더 전용 토큰인지 확인합니다.
     */
    public boolean isCalendarOnlyToken(String token) {
        try {
            Claims claims = Jwts.parserBuilder()
                    .setSigningKey(getSigningKey())
                    .build()
                    .parseClaimsJws(token)
                    .getBody();

            return claims.get("calendarOnly", Boolean.class) != null &&
                   claims.get("calendarOnly", Boolean.class);
        } catch (Exception e) {
            return false;
        }
    }

    public boolean validateToken(String token) {
        try {
            Jwts.parserBuilder()
                    .setSigningKey(getSigningKey())
                    .build()
                    .parseClaimsJws(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    public boolean isTokenExpired(String token) {
        try {
            Claims claims = getClaimsFromToken(token);
            return claims.getExpiration().before(new Date());
        } catch (JwtException | IllegalArgumentException e) {
            return true;
        }
    }
}
