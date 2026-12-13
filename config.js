/*
 * AI 비서실 대시보드 설정 — 플레이스홀더만 둔다. 비밀값(서버 키·토큰) 절대 금지.
 * GOOGLE_CLIENT_ID: Google Cloud > API 및 서비스 > 사용자 인증 정보 > OAuth 클라이언트 ID(웹 애플리케이션)
 * RELAY_BASE_URL:    Render에 배포한 릴레이 서비스 주소 (끝에 / 없이)
 */
window.APP_CONFIG = {
  GOOGLE_CLIENT_ID: "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com",
  RELAY_BASE_URL: "https://YOUR-RELAY-SERVICE.onrender.com",
  POLL_INTERVAL_MS: 26000
};
