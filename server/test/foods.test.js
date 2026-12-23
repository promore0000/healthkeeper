import { test } from 'node:test'; import assert from 'node:assert/strict'; import { PGlite } from '@electric-sql/pglite'; import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'; import { createApp } from '../src/app.js'; import { createShared } from '../src/shared.js'; import { createFoodbank, maker, portion, shapeRow } from '../src/foodbank.js'; import '../admin/csv.js';
const db = new PGlite({ extensions: { pg_trgm } }), shared = await createShared(db), bank = await createFoodbank(db), K = 'k'.repeat(16);
const s = createApp({ ai: async () => '', isPlus: async () => false, foods: q => bank.find(q), shared, bank, adminKey: K }).listen(0); s.unref(); const base = `http://127.0.0.1:${s.address().port}`;
const adm = async (body, key = K) => { const r = await fetch(base + '/admin/api/foods', { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-admin-key': key, connection: 'close' }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
const find = async q => (await (await fetch(`${base}/v1/foods?q=${encodeURIComponent(q)}`, { headers: { connection: 'close' } })).json()).foods;
const D = (code, name, origin, base, kcal, ref, brand = '') => [code, name, origin, base, kcal, '6.47', '4.70', '0.47', '3.54', '329', ref, '해당없음', brand];
const P = (code, name, kcal, ref, w, brand) => [code, name, '', '100g', kcal, '60', '8', '16', '4', '1,500', ref, w, brand];
test('1회 분량으로 바꾼다', () => {
  const x = shapeRow('D', D('D4', '가오리_회무침', '4', '100ml', '47', '270ml')); assert.equal(x.name, '가오리(회무침)'); assert.equal(x.serving, '1인분 270ml'); assert.equal(x.kcal, 127); assert.equal(x.sodium, 888); assert.equal(x.carb, 17.5);
  const c = shapeRow('P', P('P1', '왕뚜껑', '430', '80g', '110g', '(주)팔도')); assert.equal(c.serving, '1개 110g'); assert.equal(c.brand, '팔도'); assert.equal(c.kcal, 473); assert.equal(c.sodium, 1650);
  assert.equal(maker('㈜빙그레 논산공장'), '빙그레'); assert.equal(maker('농심 제2공장'), '농심'); assert.equal(maker('만두공장'), '만두공장'); assert.equal(maker('(주)빙그레김해공장'), '빙그레'); assert.equal(maker('농심안양2공장'), '농심'); assert.equal(maker('오뚜기제2공장'), '오뚜기'); assert.equal(maker('해당없음'), '');
  assert.deepEqual(portion('P', { n: 100, u: 'g' }, '30g', '1.5kg'), { n: 30, u: 'g', t: '1회' }); assert.deepEqual(portion('R', { n: 100, u: 'g' }, '', ''), { n: 100, u: 'g', t: '' });
  assert.equal(shapeRow('D', D('D', '이상함', '1', '100g', '4700', '100g')), null); assert.equal(shapeRow('D', D('D', '값없음', '1', '100g', '', '100g')), null); assert.equal(shapeRow('P', P('P', '틀림', '20', '', '', '')), null);
});
test('관리자만 넣고, 넣은 음식을 찾는다', async () => {
  const rows = [D('D3', '김치찌개', '3', '100g', '60', '400g'), D('D4', '김치찌개', '4', '100g', '55', '400g'), D('D5', '돼지고기 김치찌개', '4', '100g', '70', '400g')];
  assert.equal((await adm({ kind: 'D', run: 1, rows }, 'x')).status, 401); assert.equal((await adm({ kind: 'X', run: 1, rows })).status, 400); assert.equal((await adm({ kind: 'D', run: 1, rows })).body.n, 3); assert.equal((await adm({ kind: 'D', run: 1, done: true })).body.n, 3);
  await adm({ kind: 'P', run: 1, rows: [P('P1', '신라면', '420', '', '120g', '(주)농심'), P('P2', '김치찌개라면', '430', '', '120g', '㈜농심'), P('P2', '김치찌개라면', '430', '', '120g', '㈜농심')] }); await adm({ kind: 'P', run: 1, done: true });
  assert.deepEqual((await find('김치 찌개')).map(f => f.name), ['김치찌개', '돼지고기 김치찌개', '김치찌개라면']); assert.equal((await find('김치찌개'))[0].kcal, 240);
  assert.equal((await find('농심 신라면'))[0].brand, '농심'); assert.equal((await find('신라면농심')).length, 1); assert.equal((await find('농심신라')).length, 1); assert.equal((await find('%%')).length, 0); assert.equal((await find("';--")).length, 0);
});
test('새 자료로 바꾸고, 잘린 파일은 막는다', async () => {
  assert.equal((await adm({ kind: 'D', run: 2, done: true })).status, 409); await adm({ kind: 'D', run: 2, rows: [D('D3', '김치찌개', '3', '100g', '65', '400g')] }); assert.equal((await adm({ kind: 'D', run: 2, done: true })).body.n, 1); assert.equal((await find('김치찌개'))[0].kcal, 260); assert.equal((await find('돼지고기')).length, 0);
  const { sets } = (await adm()).body; assert.deepEqual(sets.map(x => x.n), [1, 2, 0, 0]);
});
test('원재료 두 파일은 서로 지우지 않는다', async () => {
  const R = (code, name) => [code, name, '', '100g', '80', '3', '12', '2', '0', '200', '', '', '', '국립수산과학원(표준수산물성분표)']; assert.equal(shapeRow('RS', R('R2', '홍합류_참담치(홍합)_육_생것_수입_평균')).name, '참담치(홍합), 육, 생것, 수입');
  assert.equal(rawKind('농촌진흥청_국립식량과학원_통합식품영양성분정보.csv', [R('R2', 'x')]), 'RA'); assert.equal(rawKind('해양수산부_국립수산과학원.csv'.normalize('NFD'), []), 'RS'); assert.equal(rawKind('data.csv', [R('R2', 'x')]), 'RS'); assert.equal(rawKind('data.csv', []), 'RA');
  await adm({ kind: 'RA', run: 5, rows: [R('R1', '사과_부사_생것')] }); assert.equal((await adm({ kind: 'RA', run: 5, done: true })).status, 200); await adm({ kind: 'RS', run: 6, rows: [R('R2', '홍합류_참담치(홍합)_육_생것')] }); assert.equal((await adm({ kind: 'RS', run: 6, done: true })).status, 200);
  assert.equal((await find('사과'))[0].name, '사과, 부사, 생것'); assert.equal((await find('홍합 생것')).length, 1); assert.deepEqual((await adm()).body.sets.map(x => x.n), [1, 2, 1, 1]);
});
test('같은 상품은 한 번만, 1인분을 아는 음식을 먼저', async () => {
  await adm({ kind: 'P', run: 9, rows: [P('P1', '메로나', '160', '100g', '75g', '(주)빙그레'), P('P2', '메로나', '160', '100g', '75g', '(주)빙그레김해공장'), P('P3', '메로나', '160', '100g', '', '(주)빙그레')].map(r => { const x = [...r]; x[6] = '1'; x[7] = '6'; return x; }) });
  assert.deepEqual((await find('메로나')).map(f => [f.brand, f.serving, f.kcal]), [['빙그레', '1개 75g', 120]]);
  await adm({ kind: 'D', run: 9, rows: [D('D3', '비빔밥', '3', '100g', '142', '100g'), D('D4', '비빔밥', '4', '100g', '140', '400g')] }); assert.deepEqual((await find('비빔밥')).map(f => f.serving), ['1인분 400g']);
});
test('CSV를 조각내어 읽어도 칸이 어긋나지 않는다', async () => {
  const head = '식품코드,식품명,식품기원코드,영양성분함량기준량,에너지(kcal),수분(g),단백질(g),지방(g),탄수화물(g),당류(g),나트륨(mg),1인(회)분량 참고량,식품중량,업체명\r\n'; const body = 'D1,"국, ""매운"" 국",1,100g,50,80,3,2,5,1,300,250g,해당없음,\r\nD2,김밥,3,100g,180,50,6,5,28,2,400,230g,,가게';
  const euc = Uint8Array.from([0xbd, 0xc4, 0xc7, 0xb0, 0xc4, 0xda, 0xb5, 0xe5]); assert.equal(new TextDecoder('euc-kr').decode(euc), '식품코드');
  for (const n of [1, 7, 64, 1 << 20]) { const got = []; await readFoods(new Blob(['\ufeff' + head + body]), async r => { got.push(...r); }, n); assert.equal(got.length, 2); assert.equal(got[0][1], '국, "매운" 국'); assert.deepEqual(got[1], ['D2', '김밥', '3', '100g', '180', '28', '6', '5', '2', '400', '230g', '', '가게', '']); }
  await assert.rejects(readFoods(new Blob(['이름,나이\n가,1']), async () => {}), /파일이 아니에요/);
});

// ---- 대표 검색어 100개 채점 ----
// 이름의 모양은 실제 식약처 자료를 따른다: 음식은 "큰 갈래(세부)", 원재료는 "이름, 품종, 상태", 상품은 회사 이름이 붙는다. 열량은 시험용 숫자다
const DISH = `라면 라면(김치) 라면(치즈) 라면(달걀) 라면(국물) 라면(면) 라면(짜장라면) 김치찌개 김치찌개(돼지고기) 김치찌개(참치) 된장찌개 된장찌개(두부) 순두부찌개 부대찌개 청국장찌개 국밥 국밥(돼지머리) 국밥(돼지고기) 국밥(콩나물) 국밥(순대국밥) 달걀국 달걀찜 달걀찜(새우젓) 달걀말이 달걀말이(채소) 달걀부침(달걀후라이) 달걀(삶은것) 달걀(삶은것,흰자) 달걀조림 돈가스 돈가스(치즈) 돈가스(생선) 짜장면 간짜장 짬뽕 짬뽕(해물) 짬뽕밥 탕수육 비빔밥 비빔밥(돌솥) 볶음밥(김치) 볶음밥(새우) 볶음밥(달걀) 덮밥(제육) 덮밥(회) 김밥 김밥(참치) 김밥(치즈) 주먹밥(삼각김밥) 초밥(유부) 초밥(연어) 초밥(모듬) 떡볶이 떡볶이(로제) 떡볶이(치즈) 떡볶이(짜장) 어묵국 어묵볶음 닭볶음탕 닭갈비 닭튀김(후라이드치킨) 닭튀김(양념치킨) 닭죽 제육볶음 불고기 소불고기 돼지갈비 갈비찜 갈비탕 삼겹살구이 고등어구이 냉면(물냉면) 냉면(비빔냉면) 칼국수 칼국수(해물) 잔치국수 우동 메밀국수 쌀국수 잡채 만두(군만두) 만두(찐만두) 만둣국 떡국 미역국 미역국(소고기) 북엇국 뭇국(소고기) 육개장 설렁탕 삼계탕 샤부샤부 주꾸미볶음 낙지볶음 오징어볶음 아귀찜 마라탕 배추김치 깍두기 총각김치 시금치나물 콩나물무침 멸치볶음 두부조림 두부김치 쌀밥 현미밥 잡곡밥 오므라이스 카레라이스 샐러드(닭가슴살) 샐러드(연어) 토마토스파게티 크림스파게티 피자(콤비네이션) 샌드위치(햄치즈) 샌드위치(에그) 토스트(햄치즈) 커피(아메리카노) 커피(카페라떼) 커피(바닐라라떼) 커피(카푸치노) 커피(카페모카) 녹차라떼 사과차 주스(오렌지) 고구마맛탕 감자튀김 와플 호떡 붕어빵 죽(전복) 죽(호박) 호박죽 족발 보쌈 순대 순대볶음 회(광어)`.split(' ').map(x => x.replace(',', ', '));
const SHOP = { 스타벅스: '커피(아메리카노 아이스) 커피(카페라떼 아이스) 커피(바닐라 라떼) 커피(돌체 콜드 브루) 프라푸치노(자바칩) 샌드위치(에그 베이컨) 케이크(생크림 카스텔라)', 맥도날드: '햄버거(빅맥) 햄버거(맥스파이시 상하이버거) 햄버거(1955버거) 감자튀김(후렌치 후라이 M) 닭튀김(맥너겟)', 이디야: '커피(아메리카노) 커피(카페라떼) 사과차(석류 애플라임)', 버거킹: '햄버거(와퍼) 햄버거(치즈와퍼)', 맘스터치: '햄버거(싸이버거) 감자튀김(케이준)', 메가엠지씨커피: '커피(아메리카노) 커피(메가리카노)', 배스킨라빈스: '아이스크림(엄마는 외계인) 아이스크림(민트초코)', 투썸플레이스: '커피(아메리카노) 케이크(스트로베리 초콜릿 생크림)', 서브웨이: '샌드위치(에그마요) 샌드위치(이탈리안비엠티)', 교촌치킨: '닭튀김(허니콤보) 닭튀김(교촌오리지날)', 엽기떡볶이: '떡볶이(엽기떡볶이)' };
const PACK = { 롯데칠성음료: '사과 칠성사이다 칠성사이다제로 펩시콜라 펩시제로슈거라임 오렌지주스', 코카콜라음료: '코카콜라 코카·콜라_제로 스프라이트 스프라이트_제로 환타오렌지향', 농심: '신(辛)라면 신라면블랙 신라면컵(알면) 안성탕면 너구리 짜파게티 새우깡 바나나킥', 오뚜기라면: '진라면매운맛 진라면순한맛 참깨라면 라면사리 컵누들', 삼양식품: '삼양라면 불닭볶음면 까르보불닭볶음면 라면득템', 팔도: '왕뚜껑 팔도비빔면 라면_한_그릇', 빙그레: '바나나맛우유 메로나 요플레_딸기 붕어싸만코', 매일유업: '우유 매일우유_저지방 상하목장_유기농우유 바리스타룰스_카페라떼 그릭요거트_플레인', 서울우유협동조합: '우유 나100%우유 딸기우유 초코우유', 하림: '닭가슴살 닭가슴살_블랙페퍼 치킨너겟 용가리치킨', 진성푸드: '닭가슴살', 후드원: '닭가슴살S', 씨제이제일제당: '햇반 햇반_현미밥 비비고_왕교자 스팸_클래식 비비고_김치찌개', 풀무원식품: '두부 연두부 동물복지_구운란', 오리온: '초코파이 포카칩_오리지널 꼬북칩 닥터유_단백질바', 동원에프앤비: '참치캔 고추참치 쌀밥한공기', 맛있는찬: '돈까스', 지엔티: '돈까스 치즈돈까스', 에프엠프렌즈: '돈까스김밥', 삼락식품: '돈까스_소스 떡볶이소스 김치찌개양념', 나래: '달걀볶이 계란과자', 천일식품: '달걀_듬뿍_볶음밥 새우볶음밥', 군산시농산물가공지원센터: '사과잼 딸기잼', 정남미그룹: '사과빵 바나나빵 고구마빵', 농가애: '사과뻥 고구마칩', 한경푸드: '국밥소스 국밥양념장 냉면육수', 만샘골: '국밥수육 국밥용육수', 바이오포트코리아: '아메리카노_블랙 바나나칩', 남양유업: '아메리카노 초코에몽', 동서식품: '맥심_모카골드_커피믹스 오레오', 켈로그: '그래놀라 콘푸로스트', 한솥: '치킨마요도시락 제육도시락', 매일헬스: '단백질바 셀렉스_프로틴_드링크', 엄마손: '떡뽁이_과자 김치전 떡볶이떡' , 푸드케어: '바나나퓨레 닭가슴살무조림 고구마죽', 나라푸드랩: '바나나떡 딸기떡 귤젤리', 우리제과: '귤향초콜릿 토마토크래커 두부과자 달걀과자 감자스낵 우유식빵 우유맛사탕' };
const FAR = { 'THUAN HUONG PRODUCTION TRADING': '바나나 바나나칩', 'WEST FOOD HAU GIANG': '바나나 딸기', 'VINACAFE BIEN HOA JOINT STOCK': '아메리카노 카페라떼', 'QINGDAO LIUHEGU FOOD': '라면시즈닝 김치', 'OTAFUKU SAUCE CO., LTD.': '돈까스_소스', 'COCA COLA BOTTLERS JAPAN INC.': '코카-콜라', 'DAN ON FOODS CORPORATION': '아몬드 호두 블루베리', 'KING JOY BIO-TECH': '사과 포도 단백질바' };
const RAW = `사과_부사_생것 사과_홍옥_생것 사과_생것 사과_동결건조 사과차_추출 바나나_생것 바나나_말린것 달걀_생것 달걀_삶은것 달걀_난백_생것 달걀_난황_생것 닭고기_가슴살_생것 돼지고기_삼겹살_생것 돼지고기_목심_생것 소고기_등심_생것 소고기_안심_생것 고구마_생것 고구마_찐것 고구마_구운것 감자_생것 감자_찐것 옥수수_찐것 토마토_생것 토마토_방울토마토_생것 딸기_생것 귤_생것 포도_생것 배_생것 수박_생것 블루베리_생것 아보카도_생것 브로콜리_데친것 브로콜리_생것 오이_생것 당근_생것 양배추_생것 두부 우유 아몬드_볶은것 호두_말린것 멥쌀밥_백미 멥쌀밥_현미 시금치_생것 두유 현미_생것 연어_생것 새우_생것 고등어_생것 오징어_생것 귀리_오트밀 감귤_생것 깻잎_생것 파프리카_생것`.split(' ');
/** 찾는 말 > 맨 앞에 와야 하는 것("이름" 또는 "회사/이름"). |는 둘 다 정답 */
const ASK = `사과>사과, 생것; 바나나>바나나, 생것; 달걀>달걀, 삶은것|달걀, 생것|달걀(삶은것); 계란>달걀, 삶은것|달걀, 생것|달걀(삶은것); 고구마>고구마, 생것|고구마, 찐것; 찐고구마>고구마, 찐것; 군고구마>고구마, 구운것; 감자>감자, 생것|감자, 찐것; 딸기>딸기, 생것; 귤>감귤, 생것|귤, 생것; 토마토>토마토, 생것; 방울토마토>토마토, 방울토마토, 생것; 두부>두부; 우유>우유; 아몬드>아몬드, 볶은것; 블루베리>블루베리, 생것; 아보카도>아보카도, 생것; 브로콜리>브로콜리, 데친것|브로콜리, 생것; 삶은 달걀>달걀, 삶은것|달걀(삶은것); 삶은계란>달걀, 삶은것|달걀(삶은것)
라면>라면; 김치찌개>김치찌개; 된장찌개>된장찌개; 비빔밥>비빔밥; 돌솥비빔밥>비빔밥(돌솥); 김치볶음밥>볶음밥(김치); 제육덮밥>덮밥(제육); 돼지국밥>국밥(돼지머리)|국밥(돼지고기); 콩나물국밥>국밥(콩나물); 순대국밥>국밥(순대국밥); 참치김밥>김밥(참치); 삼각김밥>주먹밥(삼각김밥); 유부초밥>초밥(유부); 물냉면>냉면(물냉면); 비빔냉면>냉면(비빔냉면); 후라이드치킨>닭튀김(후라이드치킨); 양념치킨>닭튀김(양념치킨); 아메리카노>커피(아메리카노); 카페라떼>커피(카페라떼); 바닐라라떼>커피(바닐라라떼)
계란말이>달걀말이; 계란후라이>달걀부침(달걀후라이); 달걀프라이>달걀부침(달걀후라이); 계란찜>달걀찜; 돈까스>돈가스|맛있는찬/돈까스; 치즈돈까스>돈가스(치즈)|지엔티/치즈돈까스; 자장면>짜장면; 간자장>간짜장; 닭도리탕>닭볶음탕; 쭈꾸미볶음>주꾸미볶음; 아구찜>아귀찜; 샤브샤브>샤부샤부; 북어국>북엇국; 소고기무국>뭇국(소고기); 만두국>만둣국; 떡볶기>떡볶이; 로제떡볶이>떡볶이(로제); 토마토파스타>토마토스파게티; 카페라테>커피(카페라떼); 모밀국수>메밀국수
제로콜라>코카콜라음료/코카·콜라 제로|롯데칠성음료/펩시제로슈거라임; 코카콜라제로>코카콜라음료/코카·콜라 제로; 콜라제로>코카콜라음료/코카·콜라 제로|롯데칠성음료/펩시제로슈거라임; 닭찌찌>하림/닭가슴살|진성푸드/닭가슴살|샐러드(닭가슴살); 닭가슴살>하림/닭가슴살|진성푸드/닭가슴살; 김볶밥>볶음밥(김치); 아아>커피(아메리카노); 불닭>삼양식품/불닭볶음면; 그릭요거트>매일유업/그릭요거트 플레인; 삼김>주먹밥(삼각김밥); 단백질바>매일헬스/단백질바; 프로틴바>매일헬스/단백질바; 바나나우유>빙그레/바나나맛우유; 저지방우유>매일유업/매일우유 저지방; 구운계란>풀무원식품/동물복지 구운란; 뚱바>빙그레/바나나맛우유
신라면>농심/신(辛)라면; 농심 신라면>농심/신(辛)라면; 진라면>오뚜기라면/진라면매운맛|오뚜기라면/진라면순한맛; 코카콜라>코카콜라음료/코카콜라; 칠성사이다>롯데칠성음료/칠성사이다; 햇반>씨제이제일제당/햇반; 스팸>씨제이제일제당/스팸 클래식; 비비고 만두>씨제이제일제당/비비고 왕교자|만두(군만두)|만두(찐만두); 빅맥>맥도날드/햄버거(빅맥); 맥날 빅맥>맥도날드/햄버거(빅맥); 와퍼>버거킹/햄버거(와퍼); 싸이버거>맘스터치/햄버거(싸이버거); 스타벅스 아메리카노>스타벅스/커피(아메리카노 아이스); 스벅라떼>스타벅스/커피(카페라떼 아이스)|스타벅스/커피(바닐라 라떼); 메가커피 아메리카노>메가엠지씨커피/커피(아메리카노); 배라 민트초코>배스킨라빈스/아이스크림(민트초코)
신라몀>농심/신(辛)라면; 떡뽁이>떡볶이; 떢볶이>떡볶이; 김치찌게>김치찌개; 된장지개>된장찌개; 제육볶움>제육볶음; 닥가슴살>하림/닭가슴살|진성푸드/닭가슴살; 아메리가노>커피(아메리카노); 비빔바>비빔밥; 고구미>고구마, 생것|고구마, 찐것; ㄱㅊㅉㄱ>김치찌개; ㄷㅈㅉㄱ>된장찌개; ㅂㅂㅂ>비빔밥; ㅅㄹㅁ>농심/신(辛)라면; ㅈㅇㅂㅇ>제육볶음; 매운 흑임자떡볶이>떡볶이`.split(/[;\n]\s*/).map(x => { const [q, a] = x.split('>'); return [q, a.split('|')]; });
export async function fill(bank) {
  const f = (kind, name, brand, i) => [kind + i, name.replace(/_/g, kind[0] === 'R' ? '_' : ' '), String(1 + i % 4), '100g', String(60 + (i * 37) % 240), '8', '4', '2', '1', '200', kind === 'D' ? '300g' : '30g', kind === 'P' ? '120g' : '', brand]; let i = 0; const many = (o, k, sep) => Object.entries(o).flatMap(([b, v]) => (sep ? v.split(/ (?=[^ ()]+\()/) : v.split(' ')).map(n => f(k, n, b, i++)));
  await bank.put('D', 1, [...DISH.map(n => f('D', n, '', i++)), ...many(SHOP, 'D', true)]); await bank.put('P', 1, [...many(PACK, 'P'), ...many(FAR, 'P')]); await bank.put('RA', 1, RAW.map(n => f('RA', n, '', i++)));
}
/** 맨 앞이면 1점, 셋 안이면 0.6점, 열 안이면 0.2점 */
export async function grade(bank) {
  let sum = 0; const miss = []; for (const [q, want] of ASK) { const got = (await bank.find(q)).map(r => (r.brand ? r.brand + '/' : '') + r.name), at = got.findIndex(g => want.includes(g)); const p = at === 0 ? 1 : at > 0 && at < 3 ? 0.6 : at > 0 && at < 10 ? 0.2 : 0; sum += p; if (p < 1) miss.push(`${q} [${at + 1}] ${got.slice(0, 4).join(' | ')}`); }
  return { score: Math.round(sum / ASK.length * 1000) / 10, n: ASK.length, miss };
}
test('대표 검색어 채점: 90점 이상', async () => {
  const db2 = new PGlite({ extensions: { pg_trgm } }), b2 = await createFoodbank(db2); await fill(b2); await b2.ready; const g = await grade(b2); console.log(`검색 채점 ${g.score}점 / ${g.n}개\n${g.miss.join('\n')}`); assert.ok(g.score >= 90, g.miss.join('\n'));
});
