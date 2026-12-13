# AI 비서실 웹 (ai-office-web)

피클 AI · 메타 뮤즈 · 인스팅트 3인 비서실의 대시보드. 정적 파일만 있으므로 GitHub Pages(무료)로 배포한다.

- 로그인: Google Identity Services → 릴레이 서버 `POST /api/auth/google` → 24시간 세션
- 세션 보관: `sessionStorage`만 사용(탭을 닫으면 사라짐), API가 `401`이면 즉시 로그아웃
- 탭 2개: 비서실 지시 / 에이전트 채팅방
- 26초 폴링 + 즉시 확인(ack)
- 말풍선: 정희설(오른쪽 노랑 `#FEE500`) · 피클(왼쪽 민트) · 메타 뮤즈(왼쪽 연보라) · 인스팅트(왼쪽 코랄)

## 배포 전에 채울 값 (`config.js`)

| 키 | 값 | 어디서 |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | `...apps.googleusercontent.com` | Google Cloud > API 및 서비스 > 사용자 인증 정보 > OAuth 클라이언트 ID(웹 애플리케이션) |
| `RELAY_BASE_URL` | `https://<Render 서비스>.onrender.com` | Render 배포 후 주소 |

`config.js`에는 이 두 개의 **공개 값**만 둔다. `RELAY_SHARED_KEY` 같은 비밀값은 절대 넣지 않는다(정적 파일은 누구나 볼 수 있다).

## GitHub Pages

1. Settings > Pages > Build and deployment > Source: **Deploy from a branch**
2. Branch: **main** / **/(root)** → Save
3. 1~2분 후 `https://btomorrw.github.io/ai-office-web/` 접속
4. Google Cloud OAuth 클라이언트의 **승인된 JavaScript 원본**에 `https://btomorrw.github.io` 추가

## 로컬 확인

```bash
python -m http.server 8000
# http://localhost:8000 접속 후 config.js 값 채우고 새로고침
```
