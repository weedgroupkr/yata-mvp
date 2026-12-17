'use client'

import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'

// Read only on demand. A fresh booking list invalidates the previous vehicle snapshot.
export function useCoachFleet(checkedAt:number|null) {
  const [vehicles,setVehicles]=useState<Record<string,string>>({})
  const [message,setMessage]=useState('')
  const [loading,setLoading]=useState(false)
  const generation=useRef(0)
  function invalidate(){
    generation.current++
    setVehicles({})
    setMessage('')
    setLoading(false)
  }
  useEffect(()=>{
    invalidate()
    return ()=>{generation.current++}
  },[checkedAt])
  async function check(){
    const version=++generation.current
    setVehicles({})
    setMessage('')
    setLoading(true)
    try {
      const {data,error}=await supabase.rpc('dispatch_for_coach')
      if(version!==generation.current)return
      if(error||!Array.isArray(data))throw Error()
      setVehicles(Object.fromEntries(data.map(row=>[row.id,row.vehicle+' · '+row.model])))
      setMessage(data.length?'차량이 배정된 수업에 차량 이름을 표시했습니다.':'예정된 수업에 배정된 차량이 없습니다.')
    }catch{
      if(version===generation.current)setMessage('배차를 확인하지 못했습니다. 소속 학원 담당자에게 문의해주세요.')
    }finally{
      if(version===generation.current)setLoading(false)
    }
  }
  return {vehicles,message,loading,check,invalidate}
}
