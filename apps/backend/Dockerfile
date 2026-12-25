# 1. 의존성/빌더 단계 - Maven 이미지 사용 (Wrapper 불필요)
FROM maven:3.9.8-eclipse-temurin-21 AS builder
WORKDIR /app

# 의존성 캐시 최적화: pom.xml만 먼저 복사 후 오프라인 의존성 준비
COPY pom.xml .
RUN mvn -B -DskipTests dependency:go-offline

# 소스 코드 복사 후 테스트를 포함해 빌드
COPY src ./src
RUN mvn -B clean package

# 2. 실행 단계 - 경량 JRE 런타임 사용
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# 비루트 실행 사용자 생성
RUN addgroup -S spring && adduser -S spring -G spring

# JVM 최적화 설정
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -XX:+UseG1GC"

# 실행 가능한 JAR 파일만 복사
COPY --from=builder /app/target/*.jar /app/app.jar
RUN chown spring:spring /app/app.jar

USER spring:spring

EXPOSE 8080
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
