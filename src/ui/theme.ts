/** 흰 바탕에 검은 글자. 기능마다 정해진 색을 화면 끝까지 채워 쓴다 */
export const C = {
  ground: '#FFFFFF', ink: '#17181A', sub: '#5A5F66', faint: '#6A6F76', line: '#E9EBEE', soft: '#F3F4F6', soft2: '#E6E8EC', off: '#CBCFD5',
  iron: '#17181A', iron2: '#2C2E33', fire: '#FF7A3D', fireText: '#BF3A00', fireSoft: '#FFEDE4', yellow: '#FFC93C', white: '#FFFFFF',
};
export const FONT = 'Pretendard';
/** 제목, 말풍선, 큰 숫자에 쓰는 두툼한 글꼴. 굵기는 400만 있다 */
export const DISPLAY = 'Bagel Fat One';
/** 색 면 한 벌. bg 바탕, deep 그 위의 카드·버튼, on 글자, sub 흐린 글자, mark 강조 */
export interface Tone { bg: string; deep: string; on: string; sub: string; mark: string }
export const TONE = {
  eat: { bg: '#FF7A3D', deep: '#EF622A', on: '#17181A', sub: '#3F1603', mark: '#FFFFFF' },
  burn: { bg: '#1F5B45', deep: '#164634', on: '#FFFFFF', sub: '#BFE0D1', mark: '#D6F56B' },
  water: { bg: '#BFE7FA', deep: '#97D3F0', on: '#17181A', sub: '#24506B', mark: '#0B7FC1' },
  body: { bg: '#FFC4D3', deep: '#FAA6BC', on: '#17181A', sub: '#6B2239', mark: '#FFFFFF' },
  night: { bg: '#232A56', deep: '#333C72', on: '#FFFFFF', sub: '#C3CAEE', mark: '#FFD66B' },
  mood: { bg: '#DCCFFF', deep: '#C6B3FA', on: '#17181A', sub: '#46327F', mark: '#FFFFFF' },
  dark: { bg: '#1D1E21', deep: '#2D2F34', on: '#FFFFFF', sub: '#B4B9C1', mark: '#FFC93C' },
  plain: { bg: '#FFFFFF', deep: '#F3F4F6', on: '#17181A', sub: '#5A5F66', mark: '#BF3A00' },
} satisfies Record<string, Tone>;
export type ToneName = keyof typeof TONE;
export const MACRO = { carb: { name: '탄수화물', short: '탄', color: '#FFC93C' }, protein: { name: '단백질', short: '단', color: '#FF7A3D' }, fat: { name: '지방', short: '지', color: '#232A56' } };
