package backend.fitmate.exception;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import com.fasterxml.jackson.core.JsonProcessingException;

import io.jsonwebtoken.JwtException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger logger = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    // JWT 관련 예외
    @ExceptionHandler(JwtException.class)
    public ResponseEntity<Map<String, Object>> handleJwtException(JwtException ex, WebRequest request) {
        logger.warn("JWT 예외 발생: {}, 요청: {}", ex.getMessage(), request.getDescription(false));
        
        Map<String, Object> response = createErrorResponse(
            HttpStatus.UNAUTHORIZED,
            "인증이 필요합니다",
            "JWT_ERROR"
        );
        
        return new ResponseEntity<>(response, HttpStatus.UNAUTHORIZED);
    }

    // 권한 부족 예외
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Map<String, Object>> handleAccessDeniedException(AccessDeniedException ex, WebRequest request) {
        logger.warn("권한 부족: {}, 요청: {}", ex.getMessage(), request.getDescription(false));
        
        Map<String, Object> response = createErrorResponse(
            HttpStatus.FORBIDDEN,
            "접근 권한이 없습니다",
            "ACCESS_DENIED"
        );
        
        return new ResponseEntity<>(response, HttpStatus.FORBIDDEN);
    }

    // JSON 처리 예외
    @ExceptionHandler(JsonProcessingException.class)
    public ResponseEntity<Map<String, Object>> handleJsonProcessingException(JsonProcessingException ex, WebRequest request) {
        logger.error("JSON 처리 오류: {}, 요청: {}", ex.getMessage(), request.getDescription(false));
        
        Map<String, Object> response = createErrorResponse(
            HttpStatus.BAD_REQUEST,
            "잘못된 데이터 형식입니다",
            "INVALID_JSON"
        );
        
        return new ResponseEntity<>(response, HttpStatus.BAD_REQUEST);
    }

    // 잘못된 파라미터 예외
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleIllegalArgumentException(IllegalArgumentException ex, WebRequest request) {
        logger.warn("잘못된 파라미터: {}, 요청: {}", ex.getMessage(), request.getDescription(false));
        
        Map<String, Object> response = createErrorResponse(
            HttpStatus.BAD_REQUEST,
            "잘못된 요청 파라미터입니다",
            "INVALID_PARAMETER"
        );
        
        return new ResponseEntity<>(response, HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidationException(MethodArgumentNotValidException ex, WebRequest request) {
        logger.warn("유효성 검증 실패: {}, 요청: {}", ex.getMessage(), request.getDescription(false));

        String message = ex.getBindingResult().getFieldErrors().stream()
            .findFirst()
            .map(fieldError -> fieldError.getDefaultMessage())
            .orElse("잘못된 요청입니다");

        Map<String, Object> response = createErrorResponse(
            HttpStatus.BAD_REQUEST,
            message,
            "VALIDATION_ERROR"
        );

        return new ResponseEntity<>(response, HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleMessageNotReadable(HttpMessageNotReadableException ex, WebRequest request) {
        logger.warn("요청 본문 파싱 실패: {}, 요청: {}", ex.getMessage(), request.getDescription(false));
        return new ResponseEntity<>(
            createErrorResponse(HttpStatus.BAD_REQUEST, "잘못된 요청 형식입니다", "INVALID_BODY"),
            HttpStatus.BAD_REQUEST
        );
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<Map<String, Object>> handleTypeMismatch(MethodArgumentTypeMismatchException ex, WebRequest request) {
        logger.warn("파라미터 타입 불일치: {}, 요청: {}", ex.getName(), request.getDescription(false));
        return new ResponseEntity<>(
            createErrorResponse(HttpStatus.BAD_REQUEST, "잘못된 파라미터 타입입니다", "TYPE_MISMATCH"),
            HttpStatus.BAD_REQUEST
        );
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<Map<String, Object>> handleMissingParam(MissingServletRequestParameterException ex, WebRequest request) {
        logger.warn("필수 파라미터 누락: {}, 요청: {}", ex.getParameterName(), request.getDescription(false));
        return new ResponseEntity<>(
            createErrorResponse(HttpStatus.BAD_REQUEST, "필수 파라미터가 누락되었습니다", "MISSING_PARAMETER"),
            HttpStatus.BAD_REQUEST
        );
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<Map<String, Object>> handleNoResourceFound(NoResourceFoundException ex, WebRequest request) {
        return new ResponseEntity<>(
            createErrorResponse(HttpStatus.NOT_FOUND, "요청한 리소스를 찾을 수 없습니다", "NOT_FOUND"),
            HttpStatus.NOT_FOUND
        );
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<Map<String, Object>> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex, WebRequest request) {
        return new ResponseEntity<>(
            createErrorResponse(HttpStatus.METHOD_NOT_ALLOWED, "지원하지 않는 HTTP 메서드입니다", "METHOD_NOT_ALLOWED"),
            HttpStatus.METHOD_NOT_ALLOWED
        );
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> handleMaxUploadSizeExceeded(MaxUploadSizeExceededException ex, WebRequest request) {
        logger.warn("업로드 용량 초과: {}, 요청: {}", ex.getMessage(), request.getDescription(false));
        return new ResponseEntity<>(
            createErrorResponse(HttpStatus.PAYLOAD_TOO_LARGE, "업로드 파일 크기가 허용 한도를 초과했습니다", "PAYLOAD_TOO_LARGE"),
            HttpStatus.PAYLOAD_TOO_LARGE
        );
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleDataIntegrityViolation(DataIntegrityViolationException ex, WebRequest request) {
        logger.warn("데이터 무결성 제약 위반: {}, 요청: {}", ex.getMessage(), request.getDescription(false));
        return new ResponseEntity<>(
            createErrorResponse(HttpStatus.CONFLICT, "중복되었거나 유효하지 않은 데이터입니다", "DATA_CONFLICT"),
            HttpStatus.CONFLICT
        );
    }

    // 일반적인 런타임 예외
    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, Object>> handleRuntimeException(RuntimeException ex, WebRequest request) {
        logger.error("런타임 예외: {}, 요청: {}", ex.getMessage(), request.getDescription(false), ex);
        
        Map<String, Object> response = createErrorResponse(
            HttpStatus.INTERNAL_SERVER_ERROR,
            "서버에서 오류가 발생했습니다",
            "INTERNAL_ERROR"
        );
        
        return new ResponseEntity<>(response, HttpStatus.INTERNAL_SERVER_ERROR);
    }

    // 모든 예외의 최종 처리
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleGenericException(Exception ex, WebRequest request) {
        logger.error("예상치 못한 오류: {}, 요청: {}", ex.getMessage(), request.getDescription(false), ex);
        
        Map<String, Object> response = createErrorResponse(
            HttpStatus.INTERNAL_SERVER_ERROR,
            "예상치 못한 오류가 발생했습니다",
            "UNEXPECTED_ERROR"
        );
        
        return new ResponseEntity<>(response, HttpStatus.INTERNAL_SERVER_ERROR);
    }

    private Map<String, Object> createErrorResponse(HttpStatus status, String message, String errorCode) {
        Map<String, Object> response = new HashMap<>();
        response.put("success", false);
        response.put("message", message);
        response.put("errorCode", errorCode);
        response.put("status", status.value());
        response.put("timestamp", LocalDateTime.now());
        return response;
    }
}
