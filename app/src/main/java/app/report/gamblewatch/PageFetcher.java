package app.report.gamblewatch;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 의심 사이트의 HTML 을 '글자로만' 받아옵니다. 스크립트·이미지는 받거나 실행하지 않습니다.
 * 안드로이드 클래스에 기대지 않으므로 PC(JVM)에서도 그대로 시험할 수 있습니다.
 */
public final class PageFetcher {

    public static final int MAX_BYTES = 1_500_000;
    public static final int MAX_REDIRECTS = 5;
    public static final String UA =
            "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

    public static final class Result {
        public boolean ok;
        public String requestedUrl = "";
        public String finalUrl = "";
        public int status;
        public String server = "";
        public String contentType = "";
        public String html = "";
        public String error = "";
        public final List<String> redirects = new ArrayList<>();
    }

    private PageFetcher() { }

    public static boolean isWebUrl(String url) {
        if (url == null) return false;
        String u = url.trim().toLowerCase(Locale.ROOT);
        return u.startsWith("http://") || u.startsWith("https://");
    }

    public static Result fetch(String startUrl) {
        Result out = new Result();
        try {
            String current = startUrl.trim();
            out.requestedUrl = current;
            for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
                if (!isWebUrl(current)) throw new IllegalArgumentException("http/https 주소만 검사할 수 있습니다.");
                out.redirects.add(current);
                HttpURLConnection c = (HttpURLConnection) new URL(current).openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(10_000);
                c.setReadTimeout(12_000);
                c.setRequestProperty("User-Agent", UA);
                c.setRequestProperty("Accept", "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5");
                c.setRequestProperty("Accept-Language", "ko-KR,ko;q=0.9");
                int code = c.getResponseCode();
                if (code >= 300 && code < 400) {
                    String loc = c.getHeaderField("Location");
                    c.disconnect();
                    if (loc == null) throw new IllegalStateException("이동할 주소가 없는 리다이렉트입니다.");
                    current = new URL(new URL(current), loc).toString();
                    continue;
                }
                out.status = code;
                out.finalUrl = current;
                out.server = nz(c.getHeaderField("Server"));
                out.contentType = nz(c.getContentType());
                InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
                byte[] body = in == null ? new byte[0] : readLimited(in);
                c.disconnect();
                out.html = decode(body, out.contentType);
                out.ok = true;
                return out;
            }
            throw new IllegalStateException("리다이렉트가 너무 많습니다.");
        } catch (Exception e) {
            out.ok = false;
            out.error = e.getClass().getSimpleName() + ": " + nz(e.getMessage());
            return out;
        }
    }

    private static byte[] readLimited(InputStream in) throws Exception {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[16_384];
        int n;
        while ((n = in.read(buf)) != -1) {
            bos.write(buf, 0, n);
            if (bos.size() >= MAX_BYTES) break;
        }
        in.close();
        return bos.toByteArray();
    }

    private static final Pattern CHARSET =
            Pattern.compile("charset\\s*=\\s*[\"']?([A-Za-z0-9_\\-]+)", Pattern.CASE_INSENSITIVE);

    static String decode(byte[] body, String contentType) {
        String cs = null;
        Matcher m = CHARSET.matcher(contentType == null ? "" : contentType);
        if (m.find()) cs = m.group(1);
        if (cs == null) {
            String head = new String(body, 0, Math.min(body.length, 4096), Charset.forName("ISO-8859-1"));
            Matcher m2 = CHARSET.matcher(head);
            if (m2.find()) cs = m2.group(1);
        }
        try {
            return new String(body, cs == null ? Charset.forName("UTF-8") : Charset.forName(cs));
        } catch (Exception e) {
            return new String(body, Charset.forName("UTF-8"));
        }
    }

    private static String nz(String s) { return s == null ? "" : s; }
}
