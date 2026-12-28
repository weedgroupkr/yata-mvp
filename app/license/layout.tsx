import type { ReactNode } from 'react'
import { DomesticOnly } from '@/components/license-navigation'
import { checkedOn, sources } from '@/lib/license'
import { GuideMenu, LearningProvider } from './progress'
import { Reference } from './reference'
import s from './license.module.css'

export default function LicenseLayout({ children }: { children: ReactNode }) {
  return (
    <main className={s.main}>
      <LearningProvider>
        <GuideMenu />
        {children}
      </LearningProvider>
      <DomesticOnly><aside className={s.sources} aria-label="안내 기준과 출처">
        <strong>국내 1·2종 보통 신규 취득 기준</strong> · {checkedOn} 확인
        <p>접수 일정과 시험 기준은 바뀔 수 있습니다. 응시 전 한국도로교통공단에서 최신 공지를 확인하세요.</p>
        <div>
          <Reference href={sources.order}>면허시험 순서</Reference>
          <Reference href={sources.papers}>준비물과 수수료</Reference>
          <Reference href={sources.editions}>학과시험 자료 목록</Reference>
        </div>
      </aside></DomesticOnly>
    </main>
  )
}
