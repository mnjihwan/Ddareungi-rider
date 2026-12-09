# 웹 배포 — Cloudflare Pages(`drider.kro.kr`)

작성: 2026-12-09. 대상: 웹 클라이언트(`Ddareungi-rider/web`)를 Cloudflare Pages에 올리고 `drider.kro.kr`로 연결하는 절차와, 웹이 동작하려면 백엔드 쪽에서 갖춰야 할 조건.
표기: **[사실]** 코드·명령으로 확인 / **[추정]** 판단·일반 지식 / **[미검증]** 실제 환경에서 확인 필요.

## 1. 구성

```text
브라우저 ── https://drider.kro.kr ──▶ Cloudflare Pages (web/dist 정적 파일, _headers)
   │
   └── https://<API_ORIGIN>/api/** ──▶ Spring Boot 백엔드(상시 실행 호스트, infra 프로필)
                                          ├─ DB: 대여소·5분 재고(현재 MySQL, 수집기가 기록)
                                          └─ Redis: 실시간 수량·장소 캐시·Rate Limit
```

- Pages에는 nginx의 `/api` 프록시가 없다. 웹은 빌드 시 `VITE_API_BASE_URL`로 받은 백엔드 origin을 직접 호출한다(교차 출처, CORS) [사실: `web/src/lib/apiOrigin.ts`].
- `VITE_API_BASE_URL`을 비우면 기존처럼 같은 출처의 `/api`를 쓴다. 로컬 개발(Vite 프록시)과 EC2 구성(nginx)은 그대로다.
- EC2용 자동 배포(`deploy.yml`)는 저장소 변수 `DEPLOY_TARGET=aws-ec2`가 없으면 main push 후 실행되지 않는다. Pages를 쓰는 동안 이 변수는 설정하지 않는다([deploy-ec2.md](deploy-ec2.md) 6장).

## 2. Pages 프로젝트 설정

Cloudflare 대시보드 → Workers & Pages → Create → Pages → Connect to Git에서 이 저장소를 선택한다.

| 항목 | 값 | 비고 |
|---|---|---|
| Production branch | `main` | main에 병합되면 운영 배포 |
| Framework preset | None(또는 Vite) | 아래 명령을 직접 지정 |
| Root directory | `Ddareungi-rider/web` | |
| Build command | `npm run build` | `tsc --noEmit && vite build`. 의존성은 루트 디렉터리의 `package-lock.json`으로 Pages가 설치 [추정] |
| Build output directory | `dist` | `public/_headers`가 `dist/_headers`로 복사된다 [사실] |
| Node 버전 | `Ddareungi-rider/web/.node-version`(22) | CI와 같은 메이저 버전 |

환경 변수(Settings → Variables and Secrets, Production). 모두 **빌드 시 번들에 들어가는 공개 값**이다. 서버 비밀키는 넣지 않는다.

| 변수 | 값 | 설명 |
|---|---|---|
| `VITE_API_BASE_URL` | `https://<백엔드 origin>` | 경로 없이 origin만. `https`가 아니거나 경로·쿼리가 섞이면 빌드가 실패한다 [사실: 테스트] |
| `KAKAO_MAPS_JAVASCRIPT_KEY` | 카카오 JavaScript 키 | `VITE_` 접두사 없이 이 이름 그대로. `vite.config.ts`가 번들에 넣는다 [사실] |
| `VITE_FORECAST_API_PATH` | (비움) | 예측 API가 생기면 `/stations/forecasts` |

빌드에서 주의할 점:

- 웹은 `Ddareungi-rider/mobile/src/shared/rider-contract/`의 공용 계약 코드를 상대 경로로 함께 컴파일한다 [사실]. Build watch paths를 쓸 경우 `Ddareungi-rider/web/*`와 `Ddareungi-rider/mobile/src/shared/*`를 모두 포함한다.
- 저장소에는 `bikeseoul_data` 서브모듈이 있다. Pages가 클론 단계에서 서브모듈을 받지 못하면 빌드가 실패할 수 있으므로, Cloudflare GitHub 앱에 이 수집기 저장소 접근도 허용하거나 공개 상태를 확인한다 [미검증].
- 미리보기 배포(`<커밋>.<프로젝트>.pages.dev`)의 출처는 백엔드 CORS와 카카오 도메인 목록에 없으므로 API·지도가 동작하지 않는다. 필요하면 Preview 환경 변수와 도메인 등록을 따로 하거나 미리보기 빌드를 끈다.

응답 헤더(`public/_headers`)는 EC2 nginx 설정과 같은 `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`에 더해 `X-Frame-Options: DENY`, `Strict-Transport-Security: max-age=31536000`을 붙이고, `/assets/*`(해시 파일명)만 1년 `immutable` 캐시를 준다. 나머지 파일은 Pages 기본값(`max-age=0, must-revalidate`)으로 배포 즉시 갱신되고, 없는 경로는 `index.html`로 응답한다(빌드에 `404.html`이 없음) [사실: wrangler 4.172.1 `pages dev`로 확인].

## 3. 도메인 `drider.kro.kr` 연결

- `kro.kr`은 Public Suffix List에 없다(2026-12-09 확인) [사실]. 따라서 Cloudflare는 `drider.kro.kr`을 `kro.kr`의 하위 도메인으로 보고, 네임서버를 옮기지 않고 **CNAME**으로 Pages 사용자 지정 도메인을 연결할 수 있다 [추정: Cloudflare Pages 문서의 하위 도메인 절차].
- 순서가 중요하다. Pages에서 먼저 도메인을 추가하고, 그 다음에 DNS를 바꾼다. 반대로 하면 연결 확인 전까지 522 오류가 난다 [추정].
  1. Pages 프로젝트 → Custom domains → Set up a custom domain → `drider.kro.kr` 입력.
  2. 안내된 대상(`<프로젝트>.pages.dev`)을 내도메인.한국 관리 화면에서 `drider.kro.kr`의 CNAME으로 지정한다. 내도메인.한국에서 이 이름에 CNAME을 지정할 수 있는지는 실제 화면에서 확인한다 [미검증].
  3. Pages가 연결을 확인하고 인증서를 발급하면 상태가 Active가 된다. HTTP는 HTTPS로 전환된다.
- 백엔드에 `api.drider.kro.kr` 같은 하위 이름을 쓰려면 내도메인.한국에서 하위 호스트 레코드를 만들 수 있어야 한다 [미검증]. 어렵다면 백엔드 호스트가 주는 기본 HTTPS 주소를 `VITE_API_BASE_URL`로 쓴다.

## 4. 카카오 Developers

- 앱 → 플랫폼 → Web 사이트 도메인에 `https://drider.kro.kr`과 실제로 쓸 `https://<프로젝트>.pages.dev`를 추가한다. 로컬 개발용 `http://localhost:5173`은 유지한다. 등록되지 않은 출처에서는 지도 SDK가 로드되지 않는다.
- JavaScript 키만 Pages 환경 변수에 둔다. REST API 키(`KAKAO_MAPS_REST_API_KEY`)와 서울시 키(`SEOUL_API_KEY`)는 백엔드 환경에만 둔다.

## 5. 백엔드 요건(웹 배포 전 필수)

| 항목 | 설정 | 이유 |
|---|---|---|
| HTTPS | 백엔드 공개 주소가 `https` | HTTPS 페이지에서 `http` API 호출은 브라우저가 막는다(빌드도 거부) |
| CORS | `APP_CORS_ALLOWED_ORIGINS=https://drider.kro.kr`(필요하면 `,https://<프로젝트>.pages.dev`) | 정확한 origin만 허용, 와일드카드 거부. 허용 출처 사전 요청에 `Access-Control-Allow-Origin`이 붙고, 다른 출처는 403 [사실: 로컬 확인] |
| 클라이언트 IP | 호스트 프록시가 `X-Forwarded-For`를 덮어쓰는 경우에만 `SERVER_FORWARD_HEADERS_STRATEGY=native` | Rate Limit 키는 `getRemoteAddr()`. 잘못 설정하면 모든 사용자가 한 키를 공유해 대량 429가 나거나, 클라이언트가 IP를 위조한다 [사실: `RateLimitInterceptor`] |
| 프로필·비밀 | `SPRING_PROFILES_ACTIVE=infra`, `MYSQL_URL`·`MYSQL_USER`·`MYSQL_PASSWORD`, `REDIS_HOST`·`REDIS_PORT`, `SEOUL_API_KEY`, `KAKAO_MAPS_REST_API_KEY`, `LANG=C.UTF-8` | 관리형 Redis가 비밀번호·TLS를 요구하면 Spring 표준 변수 `SPRING_DATA_REDIS_PASSWORD`, `SPRING_DATA_REDIS_SSL_ENABLED=true`를 추가한다 [추정] |
| 상태 확인 | 외부에서 `GET https://<API_ORIGIN>/api/v1/routes/status` 200 | 관리 포트(8090)의 actuator는 공개하지 않는다 |
| 점검 모드 | `CLIENT_WEB_MAINTENANCE`, `CLIENT_WEB_MAINTENANCE_MESSAGE` | 웹은 시작 시 `/api/client-config`를 같은 API origin에서 읽는다 |

## 6. Supabase를 백엔드로 쓸 때의 차이

- Supabase가 제공하는 것은 Postgres DB, 인증, 스토리지, Edge Functions(Deno)다. **Spring Boot(JVM) 서버를 실행하는 기능은 없다** [추정: Supabase 제품 구성]. API 서버는 컨테이너를 상시 실행하는 호스트가 따로 필요하다. 이미지 빌드는 `Ddareungi-rider/Dockerfile`로 하며 CI에서 통과한다 [사실].
- 백엔드는 1분마다 서울시 실시간 수량을 받아 Redis에 쓰고(`seoul-bike.api.refresh-cron`), 5초마다 스냅샷을 읽고, 10분마다 대여소 카탈로그를 다시 적재한다 [사실: 설정값]. 요청이 없을 때 멈추는 실행 방식(scale to zero)에서는 수량이 갱신되지 않으므로 최소 1개 인스턴스를 상시 실행한다.
- 현재 DB 계약은 MySQL이다. 백엔드는 `mysql-connector-j`를 쓰고, 테이블(`station`, `station_inventory_5m`)은 수집기(`bikeseoul_data`)가 Flyway로 만들고 기록한다 [사실]. 백엔드 SQL은 단순 `SELECT` 3개라 Postgres 전환은 드라이버·접속 설정 수준이지만 [사실: SQL 확인], 수집기의 스키마·적재 SQL 전환이 먼저 필요하다(수집기 저장소에서 별도 커밋 후 서브모듈 갱신).
- Supabase에는 Redis가 없다. 실시간 수량, 장소 검색 캐시, 인스턴스 간 Rate Limit이 Redis를 쓰므로 관리형 Redis가 따로 필요하다. readiness가 Redis를 제외하므로 Redis 없이도 API는 뜨지만 [사실: `application-infra.yml`], 실시간 수량은 확인 불가로 표시된다 [추정: 실시간 읽기 경로].

선택지:

| 안 | 내용 | 필요한 작업 |
|---|---|---|
| A. Supabase를 DB로 사용 | Supabase Postgres + 관리형 Redis + 백엔드·수집기 컨테이너 호스트 | 백엔드 Postgres 드라이버·설정, 수집기 Postgres 전환과 데이터 적재, Redis TLS 설정 확인 |
| B. 현재 구성 유지 | VM 1대에서 기존 `compose.yaml`(MySQL·Redis·수집기·백엔드) + HTTPS 리버스 프록시 | 코드 변경 없음. TLS 종료와 forwarded 설정, 백업 |

어느 안이든 웹 설정은 같다. 바뀌는 것은 `VITE_API_BASE_URL` 값과 백엔드 환경 변수뿐이다.

## 7. 배포 순서

1. 백엔드를 HTTPS로 띄우고 5장 설정을 적용한다. 외부에서 `/api/v1/routes/status` 200, 허용 출처의 CORS 사전 요청 200을 확인한다.
2. 카카오 Web 사이트 도메인을 등록한다(4장).
3. Pages 프로젝트를 만들고 환경 변수를 넣는다(2장). main 배포 후 `https://<프로젝트>.pages.dev`에서 지도·대여소 목록·검색·길찾기, 브라우저 콘솔의 CORS 오류 유무를 확인한다.
4. `drider.kro.kr`을 연결한다(3장). 인증서 Active 후 같은 항목과 응답 헤더를 다시 확인한다.
5. 점검 모드를 한 번 켰다 끄며 웹 점검 화면을 확인한다.

## 8. 검증 기록

2026-12-09, Linux 클라우드 컨테이너.

| 항목 | 결과 |
|---|---|
| `VITE_API_BASE_URL` 처리 | `npm --prefix Ddareungi-rider/web test` 90개 통과(origin 정규화, 경로·쿼리·인증정보·비 http(s) 거부, 배포 빌드의 http 거부). 값을 비운 빌드는 `/api/v1`, 지정한 빌드는 `https://…/api/v1`로 요청하는 것을 번들에서 확인. `http://api.…`는 빌드 실패 |
| 교차 출처 호출 | 샘플 백엔드(`local` 프로필, 18080, `APP_CORS_ALLOWED_ORIGINS=http://127.0.0.1:4173`)와 `vite preview`(4173) 빌드를 헤드리스 Chromium으로 연결. `client-config`·`status`·`routes/status`·`stations/nearby` 200, CORS 오류 0건, 대여소 목록 표시. 허용되지 않은 출처는 403 |
| `_headers`·SPA | wrangler 4.172.1 `pages dev`에서 `/`·임의 경로 200(`index.html`), `/assets/*.js`만 `max-age=31536000, immutable`, 모든 응답에 보안 헤더 |

미검증: 실제 Pages 빌드(서브모듈 클론 포함), 내도메인.한국 CNAME과 인증서 발급, 카카오 도메인 등록 후 지도, 실제 백엔드 호스트의 HTTPS·forwarded 처리.
