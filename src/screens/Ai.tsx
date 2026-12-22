import React, { useState } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { config } from '../config'; import { askConsent } from '../lib/ai'; import { ymd } from '../lib/date'; import { burn } from '../data/exercises';
import { SLOTS, type Eaten, type Slot } from '../lib/types'; import { api, ApiError, type AiWorkout } from '../services/api'; import { photoUri, pickPhoto, removePhoto } from '../services/photos';
import { uid, useStore, weightOn } from '../store'; import { useNav, type Stack } from '../nav'; import { MacroLine } from './Food';
import { alert, Btn, Card, confirm, Field, IconBtn, Row, Screen, Section, Seg, Stepper, T, toast } from '../ui/kit'; import { Keepy } from '../ui/Keepy'; import { C } from '../ui/theme';
export async function aiError(e: unknown, nav: ReturnType<typeof useNav>) {
  if (e instanceof ApiError && e.code === 'quota' && !useStore.getState().plus) { if (await confirm({ title: '무료 횟수를 다 썼어요', body: e.message, ok: 'Plus 보기' })) nav.navigate('Plus'); return; }
  await alert('AI를 불러오지 못했어요', e instanceof Error ? e.message : undefined);
}
const nowSlot = (): Slot => { const h = new Date().getHours(); return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 17 ? 'snack' : 'dinner'; };
export function Ai() {
  const r = useRoute<RouteProp<Stack, 'Ai'>>().params; const meal = r.kind === 'meal'; const nav = useNav(); const st = useStore(); const [text, setText] = useState(''); const [pic, setPic] = useState<{ saved: string; base64: string } | null>(null); const [slot, setSlot] = useState<Slot>(r.slot ?? (r.date === ymd() ? nowSlot() : 'lunch')); const [busy, setBusy] = useState(false); const [foods, setFoods] = useState<Eaten[] | null>(null); const [works, setWorks] = useState<AiWorkout[] | null>(null); const [note, setNote] = useState(''); const [fix, setFix] = useState('');
  const kg = weightOn(st, r.date);
  const photo = async (from: 'camera' | 'library') => { try { const p = await pickPhoto(from); if (p === 'denied') return void alert('카메라를 쓸 수 없어요', '휴대폰 설정에서 헬스키퍼의 카메라 권한을 켜주세요.'); if (p) { removePhoto(pic?.saved); setPic(p); } } catch { toast('사진을 불러오지 못했어요'); } };
  const go = async (again = false) => {
    if (!(await askConsent())) return; setBusy(true);
    try {
      if (meal) { const x = await api.meal({ text: [text.trim(), again && fix.trim()].filter(Boolean).join('\n') || undefined, image: pic?.base64, before: again ? foods?.map(f => `${f.name} ${f.serving}`).join(', ') : undefined }); setNote(x.note); if (!x.foods.length) { await alert('음식을 찾지 못했어요', x.note || '조금 더 자세히 적거나 다른 사진으로 해보세요.'); return; } setFoods(x.foods.map(({ guess: _g, ...f }) => ({ ...f, id: uid(), key: uid(), qty: 1, source: 'ai' as const }))); setFix(''); }
      else { const x = await api.workout(text.trim()); if (!x.items.length) { await alert('운동을 찾지 못했어요', '운동 이름과 시간을 함께 적어보세요.'); return; } setWorks(x.items); }
    } catch (e) { setBusy(false); await aiError(e, nav); } finally { setBusy(false); }
  };
  const save = () => {
    if (foods) { st.addFoods(r.date, slot, foods); if (pic) st.meal(r.date, slot, m => { removePhoto(m.photo); return { ...m, photo: pic.saved }; }); }
    if (works) st.set({ workouts: [...st.workouts, ...works.map(w => ({ id: uid(), date: r.date, name: w.name, minutes: w.minutes, kcal: burn(w.met, kg, w.minutes) }))] });
    toast('기록했어요'); nav.popToTop();
  };
  const done = foods || works;
  return (
    <Screen title={meal ? 'AI 식단 기록' : 'AI 운동 기록'} footer={done ? <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="다시 하기" kind="soft" onPress={() => { setFoods(null); setWorks(null); setFix(''); }} style={{ flex: 1 }} /><Btn title="기록하기" off={busy || !(foods?.length || works?.length)} onPress={save} style={{ flex: 1 }} /></View> : <Btn title={busy ? '' : '분석하기'} icon="spark" busy={busy} off={!text.trim() && !pic} onPress={() => go()} />}>
      {!done && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Keepy size={74} mood={busy ? 'proud' : 'great'} /><View style={{ flex: 1 }}><T v="h2">{busy ? '살펴보고 있어요' : meal ? '무엇을 드셨어요?' : '어떤 운동을 했어요?'}</T><T v="sub">{busy ? '사진에 따라 1분쯤 걸릴 수 있어요.' : meal ? '정확한 양을 몰라도 괜찮아요.' : '세트, 횟수, 시간 중 편한 대로 적으세요.'}</T></View>{busy && <ActivityIndicator color={C.green} />}</View>}
      {config.demo && !done && <Card style={{ backgroundColor: C.cornSoft }}><T v="sub" c={C.ink}>미리보기에서는 보고 있는 분의 Claude 계정으로 분석해요. 로그인이 필요하고 내 사용량을 써요.</T></Card>}
      {config.freeAi && !done && <T v="sub">얼굴이나 주소가 보이는 사진, 개인정보는 올리지 마세요. Google Gemini가 분석해요.</T>}
      {meal && <Seg items={SLOTS} value={slot} onChange={setSlot} />}
      {pic && <View><Image source={{ uri: photoUri(pic.saved) }} accessibilityLabel="분석할 음식 사진" style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 20 }} />{!done && !busy && <View style={{ position: 'absolute', right: 10, top: 10 }}><IconBtn name="x" label="사진 지우기" bg={C.card} onPress={() => { removePhoto(pic.saved); setPic(null); }} /></View>}</View>}
      {!done && <>{meal && !pic && <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="사진 찍기" icon="camera" kind="line" onPress={() => photo('camera')} style={{ flex: 1 }} /><Btn title="앨범" icon="image" kind="line" onPress={() => photo('library')} style={{ flex: 1 }} /></View>}<Field multiline maxLength={500} editable={!busy} value={text} onChangeText={setText} placeholder={meal ? '예) 김치볶음밥 한 그릇, 계란프라이 하나, 콜라 반 캔' : '예) 스쿼트 60kg 5세트 8회, 러닝머신 20분'} /></>}
      {foods && <><Card><MacroLine foods={foods} /></Card><Section title="찾은 음식"><Card style={{ paddingVertical: 4 }}>{foods.map((f, i) => <Row key={f.key} last={i === foods.length - 1} title={f.name} sub={`${f.serving}, ${Math.round(f.kcal * f.qty)}kcal`} right={<Stepper label={f.name} value={`×${f.qty}`} onDown={() => setFoods(foods.flatMap(x => (x.key !== f.key ? [x] : x.qty <= 0.5 ? [] : [{ ...x, qty: x.qty - 0.5 }])))} onUp={() => setFoods(foods.map(x => (x.key === f.key ? { ...x, qty: x.qty + 0.5 } : x)))} />} />)}</Card></Section><Section title="다르게 나왔나요?"><Field value={fix} onChangeText={setFix} maxLength={200} editable={!busy} placeholder="예) 샐러드가 아니라 버섯 국수예요" /><Btn title="고쳐서 다시 분석" kind="soft" icon="spark" busy={busy} off={!fix.trim()} onPress={() => go(true)} /></Section></>}
      {works && <Card style={{ paddingVertical: 4 }}>{works.map((w, i) => <Row key={i} last={i === works.length - 1} icon="dumbbell" title={w.name} sub={`${w.minutes}분, ${burn(w.met, kg, w.minutes)}kcal`} right={<IconBtn name="x" label={`${w.name} 빼기`} onPress={() => setWorks(works.filter((_, k) => k !== i))} />} />)}</Card>}
      {done && <T v="sub">{`${note ? note + '\n' : ''}AI가 추정한 값이라 실제와 다를 수 있어요. 양을 확인하고 기록해 주세요.`}</T>}
    </Screen>
  );
}
