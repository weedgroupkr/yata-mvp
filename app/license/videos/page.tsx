import type { Metadata } from 'next'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { bankPath, validateBank } from '@/lib/license-bank'
import { VideoLessons } from './lessons'

export const metadata: Metadata = {
  title: '운전면허 동영상 학습 | 필기 영상과 시험장별 도로주행 코스 | 야타',
  description: '한국도로교통공단 필기 동영상 문제를 풀고 해설을 확인하세요. 전국 27개 운전면허시험장의 A~D 도로주행 영상을 시험장별로 볼 수 있습니다.',
}

export default async function VideosPage() {
  // Read at build time. A visit only needs the video questions, not the whole bank.
  const source = await readFile(path.join(process.cwd(), 'public', bankPath, 'questions.json'), 'utf8')
  const movies = validateBank(JSON.parse(source)).filter(item => item.video)
  if (movies.length !== 35) throw Error('Check the video selection and home menu for the new bank')
  return <VideoLessons movies={movies}/>
}
