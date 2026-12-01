package com.worthsnap.service.controller;

import com.worthsnap.service.dto.CurrentUserDto;
import com.worthsnap.service.repository.UserRepository;
import com.worthsnap.service.security.AppPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);
    static final String SIGNED_OUT_HEADER = "X-WorthSnap-Signed-Out";

    private final UserRepository userRepository;

    public AuthController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/me")
    public ResponseEntity<CurrentUserDto> me(
            @AuthenticationPrincipal AppPrincipal principal, HttpServletRequest request) {
        if (principal == null) {
            return signedOut(request);
        }
        return userRepository
                .findById(principal.getUserId())
                .map(user -> ResponseEntity.ok(
                        new CurrentUserDto(user.getId(), user.getName(), user.getEmail(), user.getAvatarUrl())))
                .orElseGet(() -> signedOut(request));
    }

    /**
     * A 401 that says why, so a device that keeps getting signed out can tell whether it stopped
     * sending its cookie or the server no longer has the session.
     *
     * <ul>
     *   <li>{@code no-cookie}: the request carried no session cookie.
     *   <li>{@code unknown-session}: it did, but no live session matches it (expired, signed out
     *       elsewhere, or deleted).
     *   <li>{@code not-signed-in}: the session exists but isn't signed in.
     * </ul>
     */
    private ResponseEntity<CurrentUserDto> signedOut(HttpServletRequest request) {
        String reason;
        if (request.getRequestedSessionId() == null) {
            reason = "no-cookie";
        } else if (!request.isRequestedSessionIdValid()) {
            reason = "unknown-session";
        } else {
            reason = "not-signed-in";
        }
        log.info("GET /api/me signed out: {}", reason);
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .header(SIGNED_OUT_HEADER, reason)
                .build();
    }
}
