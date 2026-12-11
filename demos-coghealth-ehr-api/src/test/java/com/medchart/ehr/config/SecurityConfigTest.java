package com.medchart.ehr.config;

import com.medchart.ehr.controller.AuthController;
import com.medchart.ehr.controller.LegacyExportController;
import com.medchart.ehr.controller.PatientController;
import com.medchart.ehr.dto.PatientDTO;
import com.medchart.ehr.legacy.EncounterExportService;
import com.medchart.ehr.legacy.ReportGenerator;
import com.medchart.ehr.repository.UserRepository;
import com.medchart.ehr.service.PatientService;
import io.jsonwebtoken.CompressionCodecs;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;
import java.util.Date;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {PatientController.class, LegacyExportController.class, AuthController.class})
@Import({SecurityConfig.class, JwtTokenProvider.class})
@TestPropertySource(properties = {
    "medchart.security.jwt.secret=" + SecurityConfigTest.TEST_JWT_SECRET,
    "medchart.security.jwt.expiration=60000"
})
class SecurityConfigTest {

    static final String TEST_JWT_SECRET =
        "unit-test-only-signing-key-0123456789-0123456789-0123456789-0123456789";
    private static final String PASSWORD = "unit-test-password";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider tokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockBean
    private UserDetailsService userDetailsService;

    @MockBean
    private PatientService patientService;

    @MockBean
    private EncounterExportService encounterExportService;

    @MockBean
    private ReportGenerator reportGenerator;

    @MockBean
    private UserRepository userRepository;

    @BeforeEach
    void setUp() {
        when(userDetailsService.loadUserByUsername("provider")).thenReturn(
            User.withUsername("provider").password(passwordEncoder.encode(PASSWORD)).roles("PROVIDER").build());
        when(userDetailsService.loadUserByUsername("stale")).thenReturn(
            User.withUsername("stale").password(passwordEncoder.encode(PASSWORD)).roles("PROVIDER")
                .credentialsExpired(true).build());
        when(userDetailsService.loadUserByUsername("ghost")).thenThrow(new UsernameNotFoundException("ghost"));
        when(patientService.getPatientById(1L)).thenReturn(new PatientDTO());
        when(encounterExportService.exportEncountersForDateRange(any(), any())).thenReturn(new byte[0]);
    }

    @Test
    void anonymousRequestToPatientEndpointIsRejected() throws Exception {
        mockMvc.perform(get("/v1/patients/1")).andExpect(status().isUnauthorized());
        verify(patientService, never()).getPatientById(any());
    }

    @Test
    void anonymousRequestToBulkExportIsRejected() throws Exception {
        mockMvc.perform(get("/v1/export/encounters").param("startDate", "2024-01-01").param("endDate", "2024-12-31"))
            .andExpect(status().isUnauthorized());
        verify(encounterExportService, never()).exportEncountersForDateRange(any(), any());
    }

    @Test
    void tokenSignedWithDifferentKeyIsRejected() throws Exception {
        String forged = Jwts.builder()
            .setSubject("provider")
            .setExpiration(new Date(System.currentTimeMillis() + 60000))
            .signWith(Keys.hmacShaKeyFor(
                "attacker-controlled-key-0123456789-0123456789-0123456789-01234567".getBytes(StandardCharsets.UTF_8)),
                SignatureAlgorithm.HS512)
            .compact();

        mockMvc.perform(get("/v1/patients/1").header("Authorization", "Bearer " + forged))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenSignedWithWeakerAlgorithmIsRejected() throws Exception {
        String downgraded = Jwts.builder()
            .setSubject("provider")
            .setExpiration(new Date(System.currentTimeMillis() + 60000))
            .signWith(Keys.hmacShaKeyFor(TEST_JWT_SECRET.getBytes()), SignatureAlgorithm.HS256)
            .compact();

        mockMvc.perform(get("/v1/patients/1").header("Authorization", "Bearer " + downgraded))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void compressedTokenIsRejected() throws Exception {
        String compressed = Jwts.builder()
            .setSubject("provider")
            .setExpiration(new Date(System.currentTimeMillis() + 60000))
            .compressWith(CompressionCodecs.DEFLATE)
            .signWith(Keys.hmacShaKeyFor(TEST_JWT_SECRET.getBytes()), SignatureAlgorithm.HS512)
            .compact();

        mockMvc.perform(get("/v1/patients/1").header("Authorization", "Bearer " + compressed))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenForUserWithExpiredCredentialsIsRejected() throws Exception {
        mockMvc.perform(get("/v1/patients/1")
                .header("Authorization", "Bearer " + tokenProvider.generateTokenFromUsername("stale")))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void loginWithStaleTokenAndTrailingSlashIsPublic() throws Exception {
        String expired = Jwts.builder()
            .setSubject("provider")
            .setExpiration(new Date(System.currentTimeMillis() - 60000))
            .signWith(Keys.hmacShaKeyFor(TEST_JWT_SECRET.getBytes()), SignatureAlgorithm.HS512)
            .compact();

        mockMvc.perform(post("/api/auth/login/")
                .header("Authorization", "Bearer " + expired)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"provider\",\"password\":\"" + PASSWORD + "\"}"))
            .andExpect(status().isOk());
    }

    @Test
    void expiredTokenIsRejected() throws Exception {
        String expired = Jwts.builder()
            .setSubject("provider")
            .setExpiration(new Date(System.currentTimeMillis() - 60000))
            .signWith(Keys.hmacShaKeyFor(TEST_JWT_SECRET.getBytes()), SignatureAlgorithm.HS512)
            .compact();

        mockMvc.perform(get("/v1/patients/1").header("Authorization", "Bearer " + expired))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void malformedAndUnknownUserTokensAreRejected() throws Exception {
        mockMvc.perform(get("/v1/patients/1").header("Authorization", "Bearer not-a-jwt"))
            .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/v1/patients/1").header("Authorization", "Basic cHJvdmlkZXI6eA=="))
            .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/v1/patients/1")
                .header("Authorization", "Bearer " + tokenProvider.generateTokenFromUsername("ghost")))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void loginIsPublicAndIssuedTokenGrantsAccess() throws Exception {
        String body = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"provider\",\"password\":\"" + PASSWORD + "\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.token").exists())
            .andReturn().getResponse().getContentAsString();
        String token = body.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");

        mockMvc.perform(get("/v1/patients/1").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk());
    }

    @Test
    void registrationRequiresAdminRole() throws Exception {
        String signUp = "{\"username\":\"new\",\"email\":\"new@example.test\",\"password\":\"x\"}";

        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(signUp))
            .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(signUp)
                .header("Authorization", "Bearer " + tokenProvider.generateTokenFromUsername("provider")))
            .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/auth/register/").contentType(MediaType.APPLICATION_JSON).content(signUp)
                .header("Authorization", "Bearer " + tokenProvider.generateTokenFromUsername("provider")))
            .andExpect(status().isForbidden());
        verify(userRepository, never()).existsByUsername(anyString());
    }
}
