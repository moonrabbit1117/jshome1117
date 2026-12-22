package com.jshome1117;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.awt.Desktop;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.URLDecoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.Properties;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;

/**
 * 대문페이지 + 로그인 + GitHub 이슈(학습 기록) 서버. JDK 11 이상, 외부 라이브러리 없음.
 * 실행: IDE에서 이 파일의 main을 Run (또는 mvn compile exec:java). 실행하면 브라우저에서 index.html이 열립니다.
 * 설정: src/main/resources/config.properties (같은 이름의 환경변수 USERS, PORT, GITHUB_REPO, GITHUB_TOKEN이 있으면 그 값이 우선)
 */
public class Main {
    static final long SESSION_MS = 8 * 3600_000L;
    static final SecureRandom RNG = new SecureRandom();
    static final Map<String, String> USERS = new HashMap<>();
    static final Map<String, Object[]> SESSIONS = new ConcurrentHashMap<>(); // 토큰 -> {아이디, 만료시각}
    static final Map<String, long[]> FAILS = new ConcurrentHashMap<>();      // IP -> {실패횟수, 잠금해제시각}
    static final HttpClient HTTP = HttpClient.newHttpClient();
    static final Properties CONF = loadConf();
    static final String REPO = cfg("GITHUB_REPO", "github.repo", "naute0/study");
    static final String TOKEN = cfg("GITHUB_TOKEN", "github.token", ""); // 서버에만 있고 브라우저로는 나가지 않음
    static String cache;
    static long cacheAt;

    public static void main(String[] args) throws Exception {
        String users = cfg("USERS", "users", "");
        if (users.isBlank()) {
            System.err.println("계정이 없습니다. config.properties의 users=아이디:비밀번호,아이디2:비밀번호2 를 채워 주세요.");
            System.exit(1);
        }
        for (String p : users.split(",")) {
            int i = p.indexOf(':');
            if (i > 0) USERS.put(p.substring(0, i).trim(), p.substring(i + 1));
        }
        int port = Integer.parseInt(cfg("PORT", "port", "8080"));
        HttpServer s = HttpServer.create(new InetSocketAddress(port), 0);
        s.createContext("/", Main::page);
        s.createContext("/login", Main::login);
        s.createContext("/logout", Main::logout);
        s.createContext("/api/me", x -> json(x, user(x) != null ? 200 : 401, "{\"ok\":" + (user(x) != null) + "}"));
        s.createContext("/api/issues", Main::issues);
        s.setExecutor(Executors.newFixedThreadPool(8));
        s.start();
        String url = "http://localhost:" + port;
        System.out.println("서버 시작: " + url + "  (저장소: " + REPO + ")");
        openBrowser(url);
    }

    static void page(HttpExchange x) throws IOException {
        String p = x.getRequestURI().getPath();
        if (!p.equals("/") && !p.equals("/index.html")) { send(x, 404, "text/plain; charset=utf-8", "Not found".getBytes()); return; }
        try { send(x, 200, "text/html; charset=utf-8", readPage()); }
        catch (IOException e) { send(x, 500, "text/plain; charset=utf-8", "페이지 파일(public/index.html)을 찾지 못했습니다.".getBytes(StandardCharsets.UTF_8)); }
    }

    static void login(HttpExchange x) throws IOException {
        if (!x.getRequestMethod().equals("POST")) { send(x, 405, "text/plain", new byte[0]); return; }
        String ip = x.getRemoteAddress().getAddress().getHostAddress();
        long now = System.currentTimeMillis();
        long[] f = FAILS.computeIfAbsent(ip, k -> new long[2]);
        if (f[1] > now) { send(x, 429, "text/plain", new byte[0]); return; }
        Map<String, String> form = parseForm(new String(x.getRequestBody().readNBytes(4096), StandardCharsets.UTF_8));
        String id = form.getOrDefault("id", ""), pw = form.getOrDefault("pw", "");
        String want = USERS.get(id);
        if (want != null && MessageDigest.isEqual(sha(want), sha(pw))) {
            f[0] = 0;
            byte[] b = new byte[32];
            RNG.nextBytes(b);
            String t = Base64.getUrlEncoder().withoutPadding().encodeToString(b);
            SESSIONS.put(t, new Object[]{id, now + SESSION_MS});
            x.getResponseHeaders().add("Set-Cookie", "sid=" + t + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" + SESSION_MS / 1000);
            send(x, 204, "text/plain", new byte[0]);
        } else {
            if (++f[0] >= 5) { f[0] = 0; f[1] = now + 60_000; } // 5번 틀리면 1분 잠금
            send(x, 401, "text/plain", new byte[0]);
        }
    }

    static void logout(HttpExchange x) throws IOException {
        String t = sid(x);
        if (t != null) SESSIONS.remove(t);
        x.getResponseHeaders().add("Set-Cookie", "sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
        send(x, 204, "text/plain", new byte[0]);
    }

    static void issues(HttpExchange x) throws IOException {
        if (user(x) == null) { json(x, 401, "{\"error\":\"login\"}"); return; }
        try { json(x, 200, issuesJson()); }
        catch (Exception e) { System.err.println("GitHub 요청 실패: " + e); json(x, 502, "{\"error\":\"upstream\"}"); }
    }

    static synchronized String issuesJson() throws Exception {
        long now = System.currentTimeMillis();
        if (cache != null && now - cacheAt < 60_000) return cache; // GitHub 요청 한도를 아끼기 위해 1분 캐시
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create("https://api.github.com/repos/" + REPO + "/issues?state=all&per_page=30"))
                .timeout(Duration.ofSeconds(10))
                .header("Accept", "application/vnd.github.html+json") // body_html: GitHub가 마크다운을 변환한 HTML
                .header("User-Agent", "study-page");
        if (TOKEN != null && !TOKEN.isBlank()) b.header("Authorization", "Bearer " + TOKEN);
        HttpResponse<String> r = HTTP.send(b.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        if (r.statusCode() != 200) throw new IOException("GitHub " + r.statusCode());
        cache = r.body();
        cacheAt = now;
        return cache;
    }

    static String sid(HttpExchange x) {
        String c = x.getRequestHeaders().getFirst("Cookie");
        if (c == null) return null;
        for (String part : c.split(";")) { part = part.trim(); if (part.startsWith("sid=")) return part.substring(4); }
        return null;
    }

    static String user(HttpExchange x) {
        String t = sid(x);
        Object[] s = t == null ? null : SESSIONS.get(t);
        if (s == null) return null;
        if ((Long) s[1] < System.currentTimeMillis()) { SESSIONS.remove(t); return null; }
        return (String) s[0];
    }

    static Map<String, String> parseForm(String body) {
        Map<String, String> m = new HashMap<>();
        for (String kv : body.split("&")) {
            int i = kv.indexOf('=');
            if (i > 0) m.put(URLDecoder.decode(kv.substring(0, i), StandardCharsets.UTF_8), URLDecoder.decode(kv.substring(i + 1), StandardCharsets.UTF_8));
        }
        return m;
    }

    static byte[] sha(String s) {
        try { return MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)); }
        catch (Exception e) { throw new RuntimeException(e); }
    }

    static void json(HttpExchange x, int code, String body) throws IOException {
        send(x, code, "application/json; charset=utf-8", body.getBytes(StandardCharsets.UTF_8));
    }

    static void send(HttpExchange x, int code, String type, byte[] body) throws IOException {
        x.getResponseHeaders().set("Content-Type", type);
        x.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        x.getResponseHeaders().set("Cache-Control", "no-store");
        if (body.length == 0) x.sendResponseHeaders(code, -1);
        else { x.sendResponseHeaders(code, body.length); x.getResponseBody().write(body); }
        x.close();
    }

    static Properties loadConf() {
        Properties p = new Properties();
        try (InputStream in = Main.class.getResourceAsStream("/config.properties")) {
            if (in != null) p.load(new InputStreamReader(in, StandardCharsets.UTF_8));
        } catch (IOException ignored) { }
        return p;
    }

    /** 환경변수 > config.properties > 기본값 순서로 설정값을 읽는다. */
    static String cfg(String envName, String key, String def) {
        String v = System.getenv(envName);
        if (v == null || v.isBlank()) v = CONF.getProperty(key);
        return v == null || v.isBlank() ? def : v.trim();
    }

    static byte[] readPage() throws IOException {
        try (InputStream in = Main.class.getResourceAsStream("/public/index.html")) {
            if (in == null) throw new IOException("index.html not found");
            return in.readAllBytes();
        }
    }

    static void openBrowser(String url) {
        try {
            if (!java.awt.GraphicsEnvironment.isHeadless() && Desktop.isDesktopSupported()
                    && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) Desktop.getDesktop().browse(URI.create(url));
        } catch (Exception ignored) { }
    }
}
