import { Fragment } from 'react'
import { sources } from '@/lib/license'
import { matches, type Item } from '@/lib/license-bank'
import { Reference } from '../reference'
import { Picture } from './picture'
import s from './bank.module.css'

function SourceText({ item }: { item: Item }) {
  const { id, explanation, notes, table } = item
  const figure = notes?.[0]
  if (id === 434 && figure && explanation.includes('( )')) {
    const [start, end] = explanation.split('( )')
    return <div className={s.inlineText}>{start}<span className={s.symbol}>(<Picture inline image={figure} alt="434번 해설 그림 1 · 외부공기 유입 모드"/>)</span>{end}</div>
  }
  return <>
    {explanation && explanation.split('\n').map((paragraph, i) => <Fragment key={i}>
      <p>{paragraph}</p>
      {id === 461 && i === 0 && figure && <Picture image={figure} alt="461번 해설 그림 1 · 주의구간, 완화구간, 작업구간, 종결구간 순서로 이어지는 도로 공사장"/>}
    </Fragment>)}
    {table && <table className={s.comparison}>
      <caption>{table.caption}</caption>
      <thead><tr>{table.headers.map(title => <th key={title} scope="col">{title}</th>)}</tr></thead>
      <tbody>{table.rows.map(([label, ...values]) => <tr key={label}>
        <th scope="row">{label}</th>
        {values.map((value, i) => <td key={i}>{value}</td>)}
      </tr>)}</tbody>
    </table>}
    {id === 964 && figure && <figure className={s.signNote}>
      <Picture image={figure} alt="964번 해설 그림 1 · 건물번호판의 위아래 항목"/>
      <figcaption>그림 설명 · 위의 ‘평촌길’은 도로명이고 아래의 ‘30’은 건물번호입니다.</figcaption>
    </figure>}
    {id === 982 && <div className={s.sequence}>
      {notes?.map((img,i) => <Picture key={img.file} image={img}
        alt={'982번 해설 그림 ' + (i+1) + (i === 0 ? ' · 앞차 A가 정지선에 멈춘 모습' : ' · 앞차가 출발한 뒤 뒤차 B가 정지선에 멈춘 모습')}/>)}
    </div>}
  </>
}

export function Explanation({ item, picked }: { item: Item; picked: number[] }) {
  const correct = matches(item, picked)
  return <div className={s.explain} data-correct={correct}>
    <strong>{correct ? '정답입니다' : !picked.length ? '답을 고르지 않았어요' :
      picked.length < item.answers.length ? '답을 모두 고르지 않았어요' : '오답입니다'} · 정답 {item.answers.join(', ')}번</strong>
    {!!picked.length && !correct && <p>내 답 {picked.join(', ')}번</p>}
    <h3>공단 해설</h3>
    <SourceText item={item}/>
    <Reference href={sources.koreanPdf + '#page=' + item.page}>원본 PDF · {item.page}쪽</Reference>
  </div>
}
