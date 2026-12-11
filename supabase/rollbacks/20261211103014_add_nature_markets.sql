-- 되돌리기: supabase/migrations/20261211103014_add_nature_markets.sql
-- 자연·명소로 넣은 시장 4곳을 지운다. 분류 check는 바꾸지 않는다.
-- 적용 뒤 관리자가 소개를 고친 행은 지우지 않는다.
-- 되돌리기 전에 장소 전체를 CSV로 내려받아 둔다: select * from public.places;

delete from public.places where id = '20000000-0000-4000-8000-000000000317' and description is not distinct from '대포항에 붙은 수산시장으로, 회와 해산물 숙회를 파는 A·B·C·D동과 해산물 튀김 골목이 있어요. 대게와 랍스터, 자연산 활어회도 살 수 있어요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000318' and description is not distinct from '1965년에 등록된 상설시장으로, 매달 1일과 6일에는 5일장도 함께 서요. 거진항 옆에서 농산물, 수산물, 약초와 잡화, 분식을 살 수 있어요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000319' and description is not distinct from '대진항에 있는 수산시장이에요. 1층에서는 자연산 활어, 선어, 건어물을 팔고, 2층 식당에서는 1층에서 손질한 회를 바다를 보며 먹을 수 있어요.';
delete from public.places where id = '20000000-0000-4000-8000-000000000320' and description is not distinct from '양양에서 난 채소와 과일, 바다에서 올라온 생선, 설악산과 오대산 쪽 약재와 산열매를 사는 재래시장이에요. 건고추와 나물도 상시로 팔아요. 같은 자리에서 매달 4·9·14·19·24·29일에는 5일장이 더 열려요.';
