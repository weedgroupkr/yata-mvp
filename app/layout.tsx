import './globals.css'
import './marketplace.css'
import './ux.css'
import type { Metadata } from 'next'
import Link from 'next/link'
import { AccountProvider, SiteFrame } from '@/components/navigation'
import { SUPPORT_EMAIL, supportMailto } from '@/lib/support'
import { sitePath } from '@/lib/site-path'

export const metadata: Metadata = {
  title: '야타 | 내 주변 운전연수 교관 찾기',
  icons: { icon: { url: sitePath('/yata.svg'), type: 'image/svg+xml' } },
  description: '운전면허 보유자를 위한 제휴 학원 도로연수. 지역별 교관과 교육 차량, 요금, 일정을 비교하고 예약을 요청하세요.',
}

function KoreanFooter() {
  return (
    <footer className="siteFooter">
      <div className="container">
        <nav className="legalLinks" aria-label="이용 안내">
          <Link href="/license" prefetch={false}>운전면허 가이드</Link>
          <Link href="/en/license" lang="en" prefetch={false}>Driving in Korea</Link>
          <Link prefetch={false} href="/support">고객 문의</Link>
          <Link prefetch={false} href="/partners">학원 제휴</Link>
          <Link prefetch={false} href="/academy">학원 센터</Link>
          <Link prefetch={false} href="/terms">이용약관</Link>
          <Link prefetch={false} href="/privacy">개인정보처리방침</Link>
        </nav>
        <p>이메일 문의 · <a href={supportMailto()}>{SUPPORT_EMAIL}</a></p>
        <p>YA TA · 주식회사 위드그룹</p>
      </div>
    </footer>
  )
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <AccountProvider>
          <SiteFrame footer={<KoreanFooter/>}>{children}</SiteFrame>
        </AccountProvider>
      </body>
    </html>
  )
}
