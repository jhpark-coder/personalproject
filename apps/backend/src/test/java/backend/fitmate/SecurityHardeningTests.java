package backend.fitmate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import backend.fitmate.config.JwtTokenProvider;
import backend.fitmate.user.entity.BodyRecord;
import backend.fitmate.user.entity.User;
import backend.fitmate.user.entity.WorkoutRecord;
import backend.fitmate.user.repository.BodyRecordRepository;
import backend.fitmate.user.repository.UserRepository;
import backend.fitmate.user.repository.WorkoutRecordRepository;
import backend.fitmate.user.service.BodyRecordService;
import backend.fitmate.user.service.UserService;
import backend.fitmate.user.service.WorkoutRecordService;

class SecurityHardeningTests {

    @Test
    void jwtTokenProviderSupports32CharSecretAndSeparatesTokenTypes() {
        JwtTokenProvider provider = new JwtTokenProvider(
                mock(UserDetailsService.class),
                mock(UserRepository.class));
        ReflectionTestUtils.setField(provider, "secretKey", "12345678901234567890123456789012");
        ReflectionTestUtils.setField(provider, "tokenValidTime", 60_000L);

        String accessToken = provider.createToken(1L, "u@test.com", "User", "local", null, null, "ROLE_USER");
        String refreshToken = provider.createRefreshToken(1L);
        String calendarToken = provider.generateCalendarToken("1", "u@test.com", "User", "google", "gid", null);

        assertThat(provider.validateToken(accessToken)).isTrue();
        assertThat(provider.isAccessToken(accessToken)).isTrue();

        assertThat(provider.validateToken(refreshToken)).isTrue();
        assertThat(provider.isAccessToken(refreshToken)).isFalse();

        assertThat(provider.validateToken(calendarToken)).isTrue();
        assertThat(provider.isAccessToken(calendarToken)).isFalse();
    }

    @Test
    void userServiceSignupRejectsDuplicateEmail() {
        UserRepository userRepository = mock(UserRepository.class);
        PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);
        UserService userService = new UserService(userRepository, passwordEncoder);

        when(userRepository.existsByEmail("dup@test.com")).thenReturn(true);

        assertThatThrownBy(() -> userService.signup(
                "dup@test.com", "Password123!", "nick", "Name", "1990-01-01", "male", "01012345678", "general"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Email already exists");
    }

    @Test
    void bodyRecordServiceClearsIncomingIdToPreventIdorOverwrite() {
        BodyRecordRepository repo = mock(BodyRecordRepository.class);
        UserService userService = mock(UserService.class);
        BodyRecordService service = new BodyRecordService(repo, userService);

        User owner = new User();
        owner.setId(1L);
        when(userService.findById(1L)).thenReturn(Optional.of(owner));
        when(repo.save(any(BodyRecord.class))).thenAnswer(inv -> inv.getArgument(0));

        BodyRecord forged = new BodyRecord();
        forged.setId(999L);
        forged.setMeasureDate(LocalDate.of(2026, 5, 1));
        forged.setWeight(70.0);

        service.saveBodyRecord(1L, forged);

        ArgumentCaptor<BodyRecord> captor = ArgumentCaptor.forClass(BodyRecord.class);
        verify(repo).save(captor.capture());
        assertThat(captor.getValue().getId()).isNull();
        assertThat(captor.getValue().getUser()).isSameAs(owner);
    }

    @Test
    void workoutRecordServiceClearsIncomingIdToPreventIdorOverwrite() {
        WorkoutRecordRepository repo = mock(WorkoutRecordRepository.class);
        UserService userService = mock(UserService.class);
        WorkoutRecordService service = new WorkoutRecordService(repo, userService);

        User owner = new User();
        owner.setId(1L);
        when(userService.findById(1L)).thenReturn(Optional.of(owner));
        when(repo.save(any(WorkoutRecord.class))).thenAnswer(inv -> inv.getArgument(0));

        WorkoutRecord forged = new WorkoutRecord();
        forged.setId(888L);
        forged.setWorkoutDate(LocalDate.of(2026, 5, 1));
        forged.setWorkoutType("웨이트");
        forged.setDifficulty(WorkoutRecord.WorkoutDifficulty.MODERATE);

        service.saveWorkoutRecord(1L, forged);

        ArgumentCaptor<WorkoutRecord> captor = ArgumentCaptor.forClass(WorkoutRecord.class);
        verify(repo).save(captor.capture());
        assertThat(captor.getValue().getId()).isNull();
        assertThat(captor.getValue().getUser()).isSameAs(owner);
    }
}
