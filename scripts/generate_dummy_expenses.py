"""R123: 홍보용 9~11월 더미 지출 CSV 생성 (R113 자체 형식 = R115 가져오기 호환).

사용: python scripts/generate_dummy_expenses.py <출력 CSV 경로>
  결과를 테스트 계정의 지출 페이지 `CSV 가져오기`로 삽입한다(실제 계정에는 넣지 않음).
  시드가 고정이라 같은 스크립트는 항상 같은 파일을 만든다. 기간·상품 목록은 아래 상수를 고친다.

- 헤더 21열은 src/lib/export-format.ts 의 EXPENSE_CSV_HEADERS 와 같아야 한다.
- 가져오기는 `결제 완료` 행만 받으므로 확정 행만 만든다. 금액은 `실결제액`이다.
- ID는 새로 만든 UUID(고정 시드라 재생성해도 같은 파일), 게임ID는 공개 카탈로그의 실제 ID다.
- 개인 식별 메모·실제 거래 내역은 쓰지 않는다.
"""
import csv
import io
import random
import sys
import uuid
from datetime import date, datetime, timedelta

OUT = sys.argv[1]
rng = random.Random(20261201)

HEADERS = ["ID", "날짜", "항목명", "분류", "게임", "게임ID", "상태", "취소구분", "정가", "할인액", "포인트할인액", "사용포인트",
           "적립포인트", "실결제액", "결제수단", "포인트플랫폼", "자산차감", "기간시작", "기간종료", "메모", "생성시각"]

GAMES = {
    "원신": "a78515f8-17d1-4d51-bc42-5e4269232d1e",
    "붕괴: 스타레일": "f96e0784-1462-4dfa-84cb-f3818b93d1cc",
    "명조: 워더링 웨이브": "97e7823b-bbf4-452a-85c4-695a36431f03",
    "젠레스 존 제로": "a6990488-9bd9-4e62-8894-4b8b0bdc8e9e",
    "스텔라 소라": "e9ba7a4d-3e5c-490b-8ca3-56770918cc15",
    "에픽세븐": "7f125214-7213-4384-a5c0-eee9df42cc89",
    "이환": "b0f54b04-a944-4ce2-9901-04a9811bbe9a",
    "명일방주": "54a773e8-3b5d-4cbf-90f4-0218d4a80a6c",
    "명일방주: 엔드필드": "41a2b814-88b4-427a-a7dd-00f6bd6127b6",
    "카오스 제로 나이트메어": "fff5fa78-a36c-4e53-a1c7-6d10554b0530",
    "림버스 컴퍼니": "18cf5e59-23da-4281-8801-3aaa3fb7abc8",
}

# (게임, 상품명, 정가, 기간 일수 — 0이면 당일 상품)
GAME_ITEMS = [
    ("원신", "공월 축복", 5900, 30), ("원신", "기행", 12000, 42), ("원신", "성배 소소 패키지", 3300, 0),
    ("붕괴: 스타레일", "열차 보급 허가증", 5900, 30), ("붕괴: 스타레일", "무명의 공훈", 12000, 42),
    ("명조: 워더링 웨이브", "달빛 관측 카드", 5900, 30), ("명조: 워더링 웨이브", "선약 방송국", 12000, 42),
    ("명조: 워더링 웨이브", "심월보물집", 12000, 0), ("명조: 워더링 웨이브", "달빛 x 8080", 119000, 0),
    ("젠레스 존 제로", "로프넷 회원", 5900, 30), ("젠레스 존 제로", "리두 펀드", 12000, 42),
    ("스텔라 소라", "창업 지원 패스", 11000, 30), ("스텔라 소라", "별의 발자취 꿈길 스페셜", 4700, 0),
    ("에픽세븐", "하늘석 출석 패키지", 5500, 0), ("에픽세븐", "핫타임 패키지", 3300, 0), ("에픽세븐", "성약 실속 패키지", 5500, 0),
    ("이환", "이상 수정 채굴증", 5900, 30), ("이환", "헌터 보급", 12000, 42), ("이환", "듀얼 주사위 패키지", 1200, 0),
    ("명일방주", "먼슬리카드", 6000, 30), ("명일방주", "로도스 아일랜드 지원 팩", 37000, 0), ("명일방주", "스타터 싱크 팩", 4400, 0),
    ("명일방주: 엔드필드", "월정액", 5900, 30), ("명일방주: 엔드필드", "프로토콜 통행증", 12000, 42),
    ("명일방주: 엔드필드", "헤드헌팅 조합 패키지", 20000, 0), ("명일방주: 엔드필드", "스페셜 무기고 징표 패키지", 18000, 0),
    ("카오스 제로 나이트메어", "코로노미콘 월간 패키지", 5900, 30), ("카오스 제로 나이트메어", "아르키아논 보급", 12000, 42),
    ("림버스 컴퍼니", "림버스 패스", 15000, 30),
]

SUBS = [  # 정기 구독: 이름, 금액, 매달 결제일
    ("Google AI Pro", 7300, 3), ("쿠팡 와우 멤버십", 7890, 9), ("유튜브 프리미엄", 13900, 14),
    ("Claude Pro", 30000, 21), ("노벨피아", 14900, 25), ("Google Play Pass", 6500, 29),
]

FOOD = [("편의점", 2500, 6200), ("메가커피", 2300, 4500), ("스타벅스", 4700, 7800), ("버거킹", 9200, 15400),
        ("치킨", 18000, 23000), ("라멘", 10000, 17000), ("배달 음식", 14000, 28000), ("분식", 7000, 12000),
        ("마트 장보기", 12000, 45000), ("베이커리", 3500, 9000)]
TRANSPORT = [("지하철·버스 충전", 20000, 30000), ("택시", 8500, 19000), ("KTX 승차권", 36500, 59800)]
LIFE = [("문구류 구매", 1500, 9000), ("생필품 구매", 15900, 38000), ("세제·휴지 구매", 9900, 21000), ("약국", 4500, 13000)]
ETC = [("친구 생일 선물", 5000, 35000), ("도서 구매", 14000, 28000), ("영화 관람", 14000, 28000), ("취미 용품", 8000, 45000)]

MONTHS = [(2026, 9, 30), (2026, 10, 31), (2026, 11, 30)]


def kst(d: date, hour: int, minute: int, second: int) -> str:
    return datetime(d.year, d.month, d.day, hour, minute, second).strftime("%Y-%m-%dT%H:%M:%S+09:00")


def rnd_time(d: date) -> str:
    return kst(d, rng.randint(7, 23), rng.randint(0, 59), rng.randint(0, 59))


def round100(value: int) -> int:
    return max(100, int(round(value / 100.0)) * 100)


rows = []


def add(d, title, category, game, price, discount=0, point_discount=0, used=0, earned=0, method="내 지갑",
        platform="", deduct="Y", start="", end="", memo="", created=None):
    final = price - discount - point_discount
    assert final >= 0 and (earned == 0 or platform), (title, price, discount, point_discount, earned, platform)
    rows.append([
        str(uuid.UUID(int=rng.getrandbits(128), version=4)), d.isoformat(), title, category, game,
        GAMES.get(game, ""), "결제 완료", "", price, discount, point_discount, used, earned, final, method, platform,
        deduct, start, end, memo, created or rnd_time(d),
    ])


for year, month, last in MONTHS:
    first = date(year, month, 1)
    # 정기 구독 (분류 정기 구독, 기간 없음)
    for name, price, day in SUBS:
        d = date(year, month, min(day, last))
        add(d, name, "정기 구독", "", price, created=kst(d, 9, 0, 0))

    # 게임: 월 13~16건. 상품은 중복 포함 허용(같은 상품을 다른 날 다시 결제할 수 있음)
    for _ in range(rng.randint(13, 16)):
        game, title, price, span = rng.choice(GAME_ITEMS)
        d = first + timedelta(days=rng.randint(0, last - 1))
        start, end = ("", "")
        if span:
            start, end = d.isoformat(), (d + timedelta(days=span)).isoformat()
        elif rng.random() < 0.8:
            start = end = d.isoformat()
        discount = 0
        if rng.random() < 0.25:
            discount = round100(price * rng.choice([0.1, 0.2, 0.5]))
        if rng.random() < 0.2:  # 네이버페이 + 갤럭시 스토어 페이백 (자산 미차감)
            final = price - discount
            memo = "[갤스 페이백: 30%]" if rng.random() < 0.6 else ""
            earned = int(final * 0.3) if memo else int(final * 0.001)
            add(d, title, "게임", game, price, discount, 0, 0, earned, "네이버페이", "Galaxy Store", "N", start, end, memo)
        else:  # 내 지갑 + 구글 플레이 포인트
            final = price - discount
            boosted = rng.random() < 0.4
            memo = "[구글 부스트: 3배]" if boosted else ""
            earned = int(final * (0.03 if boosted else 0.01))
            add(d, title, "게임", game, price, discount, 0, 0, earned, "내 지갑", "Google Play", "Y", start, end, memo)

    # 일상 지출 (식비 9~11, 교통 3, 생활 3~4, 기타 3~4)
    def spend(pool, category, count):
        for _ in range(count):
            title, low, high = rng.choice(pool)
            d = first + timedelta(days=rng.randint(0, last - 1))
            price = round100(rng.randint(low, high))
            method, deduct = ("내 지갑", "Y") if rng.random() < 0.7 else ("네이버페이", "N")
            add(d, title, category, "", price, method=method, deduct=deduct, start=d.isoformat(), end=d.isoformat())

    spend(FOOD, "식비", rng.randint(9, 11))
    spend(TRANSPORT, "교통", 3)
    spend(LIFE, "생활", rng.randint(3, 4))
    spend(ETC, "기타", rng.randint(3, 4))

rows.sort(key=lambda r: (r[1], r[2], r[0]))

buffer = io.StringIO(newline="")
writer = csv.writer(buffer, lineterminator="\r\n", quoting=csv.QUOTE_MINIMAL)
writer.writerow(HEADERS)
writer.writerows(rows)
with open(OUT, "w", encoding="utf-8-sig", newline="") as handle:  # UTF-8 BOM (R113 내보내기와 같음)
    handle.write(buffer.getvalue())

total = sum(r[13] for r in rows)
print(f"rows={len(rows)} total_final={total} first={rows[0][1]} last={rows[-1][1]}")
