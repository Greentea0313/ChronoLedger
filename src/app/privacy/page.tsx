import type { Metadata } from "next"
import Link from "next/link"
import { getSiteUrl } from "@/lib/public-catalog"

// R146 (D6-B): 비로그인으로 열리는 정적 개인정보 안내 페이지. 본문은 사용자가 승인한 문구 그대로이며 서버 데이터를 읽지 않음.
const TITLE = "개인정보 안내"
const DESCRIPTION = "가챠노트가 어떤 정보를 왜 모으고, 얼마나 오래 보관하며, 어떻게 지울 수 있는지 안내합니다."

export function generateMetadata(): Metadata {
  const site = getSiteUrl()
  return {
    title: TITLE,
    description: DESCRIPTION,
    ...(site ? { metadataBase: new URL(site), alternates: { canonical: `${site}/privacy` } } : {}),
  }
}

const COLLECTED: ReadonlyArray<readonly [string, string]> = [
  ["계정 정보", "로그인에 쓰는 이메일 주소와 비밀번호(비밀번호는 암호화되어 저장됨), 또는 Google 로그인 계정 정보, 닉네임"],
  ["가계부 데이터", "직접 입력한 지출·예산·정기 구독·스토어 포인트 내역, 즐겨찾는 일정, 등록한 게임 정보와 아이콘 이미지, 일정·게임 등록 요청"],
  ["알림 정보", "알림을 켠 경우 브라우저가 발급한 푸시 알림 주소와 기기 종류 표시"],
  ["접속 수단 기록", "계정별로 웹·데스크톱·모바일 앱 중 어떤 수단으로 접속했는지와 처음·마지막 접속 시각"],
  ["게스트 방문 기록", "로그인하지 않고 방문한 기기를 무작위 값에서 만든 해시(되돌릴 수 없는 값)와 접속 수단, 처음·마지막 방문 시각. 이름·이메일·IP 주소는 저장하지 않으며 계정과 연결되지 않음"],
  ["사용 통계", "어떤 화면·탭을 열었는지, 화면에 머문 시간, 주요 버튼을 누른 횟수를 접속 수단별로 하루 단위로 모은 값"],
  ["오류 기록", "화면에서 오류가 났을 때의 오류 종류와 내용, 발생한 화면과 앱 버전, 접속 수단, 횟수. 로그인하지 않은 방문자의 화면 오류도 포함하며, 숫자·주소·한글처럼 입력한 내용일 수 있는 부분은 가린 뒤 저장함. 계정·IP 주소·기기 식별정보와 연결하지 않아 누가 겪었는지 알 수 없음"],
]

const PURPOSES: ReadonlyArray<string> = [
  "계정 정보: 로그인과 본인 확인",
  "가계부 데이터: 지출 기록·예산 관리·포인트 계산 등 서비스 본래 기능 제공",
  "알림 정보: 일정 알림 발송",
  "접속 수단 기록, 게스트 방문 기록: 웹·데스크톱·모바일 앱별 이용 규모 파악",
  "사용 통계: 자주 쓰이지 않는 화면과 기능을 찾아 서비스를 개선",
  "오류 기록: 오류 원인 파악과 수정",
]

const RETENTION: ReadonlyArray<string> = [
  "계정 정보와 가계부 데이터: 계정을 유지하는 동안 보관하며, 탈퇴 처리가 끝나면 함께 영구 삭제됩니다.",
  "사용 통계: 기록일로부터 90일 뒤 자동 삭제됩니다. 탈퇴 처리가 끝나면 90일이 지나지 않았어도 함께 삭제됩니다.",
  "게스트 방문 기록: 마지막 방문일로부터 90일 뒤 자동 삭제됩니다.",
  "오류 기록: 기록일로부터 90일 뒤 자동 삭제됩니다.",
  "접속 수단 기록: 계정을 유지하는 동안 보관하며, 탈퇴 처리가 끝나면 함께 삭제됩니다.",
]

const PROCESSORS: ReadonlyArray<readonly [string, string]> = [
  ["Supabase", "로그인 인증, 데이터베이스, 이미지 저장소"],
  ["Cloudflare", "웹 사이트 호스팅과 전송"],
  ["Google", "Google 계정으로 로그인하는 경우의 인증, 비밀번호 재설정 인증번호 등 계정 관련 메일 발송(Gmail)"],
  ["브라우저 제조사의 푸시 서비스", "알림을 켠 경우 푸시 알림 전달(사용하는 브라우저에 따라 제조사가 다름)"],
]

function DataTable({ head, rows }: { head: readonly [string, string]; rows: ReadonlyArray<readonly [string, string]> }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface-2 text-content">
          <tr>
            <th scope="col" className="w-1/4 px-3 py-2 font-semibold">{head[0]}</th>
            <th scope="col" className="px-3 py-2 font-semibold">{head[1]}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line bg-surface text-content-secondary">
          {rows.map(([name, description]) => (
            <tr key={name}>
              <th scope="row" className="px-3 py-2 align-top font-medium text-content">{name}</th>
              <td className="px-3 py-2">{description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-app text-content">
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6">
        <header className="space-y-2">
          <h1 className="text-2xl font-bold text-primary">{TITLE}</h1>
          <p className="text-sm leading-relaxed text-content-secondary">{DESCRIPTION}</p>
          <p className="text-sm text-content-secondary">시행일: 2027년 1월 2일</p>
        </header>

        <section aria-labelledby="privacy-collected" className="space-y-3">
          <h2 id="privacy-collected" className="text-lg font-semibold">1. 수집하는 정보</h2>
          <DataTable head={["구분", "내용"]} rows={COLLECTED} />
          <p className="text-sm leading-relaxed text-content-secondary">
            입력한 금액·메모·게임 정보는 사용 통계에 포함되지 않습니다. 사용 통계에는 IP 주소와 기기 고유 식별정보도 담지 않습니다.
          </p>
          <p className="text-sm leading-relaxed text-content-secondary">
            같은 IP 주소에서 하루에 새로 등록되는 게스트 방문 수를 제한하기 위해 IP 주소로 만든 하루 단위 해시를 임시로 쓰며, 이 값은 그날이 지나면 삭제됩니다.
          </p>
        </section>

        <section aria-labelledby="privacy-purpose" className="space-y-3">
          <h2 id="privacy-purpose" className="text-lg font-semibold">2. 수집 목적</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-content-secondary">
            {PURPOSES.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
          <p className="text-sm leading-relaxed text-content-secondary">수집한 정보를 광고에 쓰거나 판매하지 않습니다.</p>
        </section>

        <section aria-labelledby="privacy-retention" className="space-y-3">
          <h2 id="privacy-retention" className="text-lg font-semibold">3. 보관 기간</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-content-secondary">
            {RETENTION.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="privacy-processors" className="space-y-3">
          <h2 id="privacy-processors" className="text-lg font-semibold">4. 처리 위탁</h2>
          <p className="text-sm leading-relaxed text-content-secondary">
            서비스 운영을 위해 아래 업체의 서비스를 이용합니다. 위 정보는 이 업체들의 서버에 저장되거나 이 업체들을 거쳐 전달됩니다. 이 외의 제3자에게 제공하지 않으며, 외부 분석 서비스는 사용하지 않습니다.
          </p>
          <DataTable head={["업체", "위탁 내용"]} rows={PROCESSORS} />
        </section>

        <section aria-labelledby="privacy-optout" className="space-y-3">
          <h2 id="privacy-optout" className="text-lg font-semibold">5. 사용 통계 끄는 방법</h2>
          <p className="text-sm leading-relaxed text-content-secondary">
            설정 &gt; 개인 탭의 「사용 통계 수집」 스위치를 끄면 이후 사용 통계가 수집되지 않습니다. 끄는 즉시 지금까지 저장된 내 사용 통계도 모두 삭제됩니다. 다시 켜면 그때부터 새로 모으기 시작합니다.
          </p>
          <p className="text-sm leading-relaxed text-content-secondary">계정 탈퇴는 설정 화면에서 요청할 수 있습니다.</p>
        </section>

        <section aria-labelledby="privacy-contact" className="space-y-3">
          <h2 id="privacy-contact" className="text-lg font-semibold">6. 문의처</h2>
          <p className="text-sm leading-relaxed text-content-secondary">
            개인정보에 관한 문의, 열람·삭제 요청은 앱 안의 건의 기능으로 보내 주세요.
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-content-secondary">
            <li>문의처: 로그인 후 게임 화면의 「+ 추가 요청」 &gt; 요청 종류 「기타 건의」</li>
          </ul>
        </section>

        <section aria-labelledby="privacy-changes" className="space-y-3">
          <h2 id="privacy-changes" className="text-lg font-semibold">7. 안내 변경</h2>
          <p className="text-sm leading-relaxed text-content-secondary">
            이 안내를 바꾸면 이 페이지에 새 내용과 시행일을 올립니다.
          </p>
        </section>

        <footer className="border-t border-line pt-6 text-sm text-content-secondary">
          <Link href="/" className="text-info underline-offset-4 hover:underline">
            처음 화면으로
          </Link>
        </footer>
      </div>
    </main>
  )
}
