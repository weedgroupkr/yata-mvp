import Link from 'next/link'
import type { ReactNode } from 'react'
import { SUPPORT_EMAIL, OPERATOR_NAME, supportMailto } from '@/lib/support'
import { privacyVersion, termsVersion } from '@/lib/notices'
import s from './service-notice.module.css'

export function ServiceNotice({privacy=false,children}:{privacy?:boolean;children:ReactNode}) {
  const version=privacy?privacyVersion:termsVersion
  return <main className={'container section pageTop '+s.main}>
    <header>
      <span>YA TA　/　주식회사 위드그룹</span>
      <h1>{privacy?'개인정보처리방침':'이용약관'}</h1>
      <p>시행일 {version.slice(0,10)} · 문서 버전 {version}</p>
    </header>
    <nav aria-label="이용 안내 문서">
      <Link href="/terms" aria-current={!privacy?'page':undefined}>이용약관</Link>
      <Link href="/privacy" aria-current={privacy?'page':undefined}>개인정보처리방침</Link>
      <Link href="/support">고객센터</Link>
    </nav>
    <article>{children}</article>
    <footer>
      <strong>주식회사 위드그룹 · {privacy?'개인정보 보호책임자':'대표'} {OPERATOR_NAME}</strong>
      <p>서비스와 개인정보 문의는 <a href={supportMailto(privacy?'account':'general')}>{SUPPORT_EMAIL}</a>로 접수합니다.
      비밀번호, 인증번호, 신분증이나 면허증 사진을 첨부하지 마세요.</p>
    </footer>
  </main>
}
