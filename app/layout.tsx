import './globals.css'
import './marketplace.css'
import './ux.css'
import type { Metadata } from 'next'
import Link from 'next/link'
import { AccountProvider, BottomNav, Header } from '@/components/navigation'
import { SUPPORT_EMAIL, supportMailto } from '@/lib/support'

export const metadata: Metadata = {
  title: '야 타 | 내 주변 운전 교관 찾기',
  description: '운전면허 보유자를 위한 제휴 학원 도로연수. 지역별 교관과 교육 차량, 요금, 일정을 비교하고 예약을 요청하세요.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <a className="skipLink" href="#main-content">본문으로 바로가기</a>
        <AccountProvider>
        <Header />
        <div id="main-content" tabIndex={-1}>{children}</div>
        <footer className="siteFooter">
          <div className="container">
            <nav className="legalLinks" aria-label="이용 안내">
              <Link href="/support">고객 문의</Link>
              <Link href="/partners">학원 제휴</Link>
              <Link href="/academy">학원 센터</Link>
              <Link href="/terms">이용약관</Link>
              <Link href="/privacy">개인정보처리방침</Link>
            </nav>
            <p>이메일 문의 · <a href={supportMailto()}>{SUPPORT_EMAIL}</a></p>
            <p>YA TA · 주식회사 위드그룹</p>
          </div>
        </footer>
        <BottomNav />
        </AccountProvider>
      </body>
    </html>
  )
}
