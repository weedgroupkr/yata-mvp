'use client'
import { AcademyInfo } from '@/components/academy-info'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { ServiceRegionPicker } from '@/components/service-region-picker'

type InstructorProfile = {
  id: string
  name: string
  area: string
  specialties: string[]
  licenses: string[]
  vehicle: string
  vehicle_year: number | null
  transmission: string | null
  dual_brake: boolean
  insurance_verified: boolean
  intro: string | null
  active: boolean
}

export default function InstructorProfilePage() {
  const router = useRouter()

  const [profile, setProfile] =
    useState<InstructorProfile | null>(null)

  const [name, setName] = useState('')
  const [area, setArea] = useState('')
  const [vehicle, setVehicle] = useState('')
  const [vehicleYear, setVehicleYear] = useState('')
  const [transmission, setTransmission] = useState('자동')
  const [dualBrake, setDualBrake] = useState(false)
  const [insuranceVerified, setInsuranceVerified] =
    useState<boolean | null>(null)
  const [intro, setIntro] = useState('')

  const [specialties, setSpecialties] =
    useState<string[]>([])

  const [licenses, setLicenses] =
    useState<string[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const specialtyOptions = [
    '장롱면허',
    '초보운전',
    '주차',
    '도심주행',
    '고속도로',
    '야간운전',
    '장거리',
    '차선변경',
  ]

  const licenseOptions = [
    '1종 보통',
    '2종 보통',
    '1종 대형',
    '원동기',
    '2종 소형',
  ]

  useEffect(() => {
    async function loadProfile() {
      try {
        setLoading(true)
        setError('')

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) {
          router.replace('/login?next=%2Fdashboard%2Finstructor%2Fprofile')
          return
        }

        const {
          data: userProfile,
          error: profileError,
        } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle()

        if (profileError) {
          setError(
            '사용자 권한을 확인하지 못했습니다. 잠시 후 다시 시도해주세요.'
          )
          return
        }

        if (!userProfile) {
          setError(
            '사용자 프로필을 찾을 수 없습니다.'
          )
          return
        }

        if (userProfile.role !== 'instructor') {
          router.replace('/instructor')
          return
        }

        const { data, error } = await supabase
          .from('instructors')
          .select(`
            id,
            name,
            area,
            specialties,
            licenses,
            vehicle,
            vehicle_year,
            transmission,
            dual_brake,
            insurance_verified,
            intro,
            active
          `)
          .eq('user_id', user.id)
          .maybeSingle()

        if (error) {
          setError(
            '교관 프로필을 불러오지 못했습니다. 다시 시도해주세요.'
          )
          return
        }

        if (!data) {
          router.replace('/instructor/register')
          return
        }

        const instructor =
          data as InstructorProfile

        setProfile(instructor)

        setName(instructor.name || '')
        const { data: serviceRegions, error: regionError } = await supabase.from('instructor_service_regions').select('region_name').eq('instructor_id', instructor.id).eq('active', true)
        if (regionError) { setError('활동지역을 불러오지 못했습니다. 새로고침 후 다시 시도해주세요.'); return }
        setArea(serviceRegions?.length ? serviceRegions.map(r => r.region_name).join(', ') : instructor.area || '')
        setSpecialties(
          instructor.specialties || []
        )
        setLicenses(
          instructor.licenses || []
        )
        setVehicle(
          instructor.vehicle || ''
        )

        setVehicleYear(
          instructor.vehicle_year
            ? String(instructor.vehicle_year)
            : ''
        )

        setTransmission(
          instructor.transmission || '자동'
        )

        setDualBrake(
          instructor.dual_brake || false
        )

        setInsuranceVerified(
          instructor.insurance_verified || false
        )

        setIntro(
          instructor.intro || ''
        )
      } catch (err) {
        console.error(err)

        setError(
          '교관 프로필을 불러오는 중 오류가 발생했습니다.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadProfile()
  }, [router])

  function toggleSpecialty(value: string) {
    setSpecialties((current) =>
      current.includes(value)
        ? current.filter(
            (item) => item !== value
          )
        : [...current, value]
    )
  }

  function toggleLicense(value: string) {
    setLicenses((current) =>
      current.includes(value)
        ? current.filter(
            (item) => item !== value
          )
        : [...current, value]
    )
  }

  async function handleSave() {
    if (!profile || saving) return

    if (!name.trim()) {
      setMessage(
        '교관 이름을 입력해주세요.'
      )
      return
    }

    if (!area.trim()) {
      setMessage(
        '활동지역을 한 곳 이상 선택해주세요.'
      )
      return
    }

    if (!vehicle.trim()) {
      setMessage(
        '교육차량을 입력해주세요.'
      )
      return
    }
    if (vehicleYear && (!/^\d{4}$/.test(vehicleYear) || Number(vehicleYear) < 1990 || Number(vehicleYear) > 2100)) {
      setMessage('차량 연식은 1990년부터 2100년 사이의 연도로 입력해주세요.')
      return
    }

    if (specialties.length === 0) {
      setMessage(
        '전문 연수 분야를 1개 이상 선택해주세요.'
      )
      return
    }

    if (licenses.length === 0) {
      setMessage(
        '자격 / 교육 가능 종별을 1개 이상 선택해주세요.'
      )
      return
    }

    try {
      setSaving(true)
      setMessage('')

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.replace('/login?next=%2Fdashboard%2Finstructor%2Fprofile')
        return
      }

      const { error } = await supabase.rpc('save_teaching_profile', {
        target_instructor_id: profile.id,
        profile_data: {
          name: name.trim(), area: area.trim(), specialties, licenses,
          vehicle: vehicle.trim(), vehicle_year: vehicleYear ? Number(vehicleYear) : null,
          transmission, dual_brake: dualBrake, intro: intro.trim() || null,
        },
      })

      if (error) {
        setMessage(
          '교관 정보를 저장하지 못했습니다. 입력 항목을 확인한 후 다시 시도해주세요.'
        )
        return
      }

      // Saving can revoke both approvals. Never leave the old badge visible
      // or report a failed save if only the follow-up read failed.
      setInsuranceVerified(null)
      try {
        const { data: status, error: statusError } = await supabase.from('instructors')
          .select('insurance_verified,active').eq('id', profile.id).eq('user_id', user.id).single()
        if (statusError || !status || typeof status.insurance_verified !== 'boolean') throw statusError
        setInsuranceVerified(status.insurance_verified)
        const visibility = status.active ? '현재 공개 중입니다.' : '현재 비공개입니다.'
        const insurance = status.insurance_verified ? '보험 확인이 완료되었습니다.' : '운영자의 보험 확인이 필요합니다.'
        setMessage(`교관 프로필이 저장되었습니다. ${visibility} ${insurance}`)
      } catch {
        setMessage('교관 프로필이 저장되었습니다. 공개와 보험 상태는 확인하지 못했습니다. 새로고침 후 확인해주세요.')
      }
    } catch (err) {
      console.error(err)

      setMessage(
        '교관 프로필 저장 중 오류가 발생했습니다.'
      )
    } finally {
      setSaving(false)
    }
  }

  const inputStyle = {
    width: '100%',
    padding: '14px',
    borderRadius: 10,
    border: '1px solid #ddd',
    fontSize: 16,
  }

  if (loading) {
    return (
      <main className="container section">
        <div className="panel">
          교관 권한을 확인하는 중...
        </div>
      </main>
    )
  }

  if (error) {
    return (
      <main className="container section">
        <div className="panel">
          <strong>
            교관 프로필 오류
          </strong>

          <p>{error}</p>
          <button type="button" className="ghostBtn" onClick={() => window.location.reload()}>다시 확인</button>
          <Link className="textLink" href="/dashboard/instructor">교관센터로 돌아가기</Link>
        </div>
      </main>
    )
  }

  if (!profile) {
    return null
  }

  return (
    <main className="container section">
      <div
        style={{
          maxWidth: 780,
          margin: '0 auto',
        }}
      >
        <div className="pageHead" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div style={{ flex: '1 1 400px' }}>
            <span>
              INSTRUCTOR PROFILE
            </span>

            <h1>
              교관 프로필 관리
            </h1>
            <Link className="textLink" href="/dashboard/instructor">교관센터로 돌아가기</Link>
            <p id="profile-review-notice" style={{ wordBreak: 'keep-all', marginBottom: 0 }}>
              교육 가능 종별, 차량 정보(차종·연식·변속기), 보조브레이크를 변경하면 프로필 공개와 보험 확인이 해제됩니다.
              운영자가 다시 확인한 후에 공개할 수 있습니다.
            </p>
          </div>

          <button
            aria-describedby="profile-review-notice"
            style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
            className="primaryBtn"
            onClick={handleSave}
            disabled={saving}
          >
            {saving
              ? '저장 중...'
              : '변경사항 저장'}
          </button>
        </div>

        {message && <p role="status" className="panel" style={{ marginBottom: 14, fontWeight: 700 }}>{message}</p>}
        <fieldset
          disabled={saving}
          onChange={() => setMessage('')}
          className="panel"
          style={{
            minWidth: 0,
            margin: 0,
            display: 'grid',
            gap: 30,
          }}
        >
          <section>
            <h3>기본 정보</h3>

            <div
              style={{
                display: 'grid',
                gap: 18,
                marginTop: 16,
              }}
            >
              <label>
                <div
                  style={{
                    fontWeight: 700,
                    marginBottom: 8,
                  }}
                >
                  교관 이름
                </div>

                <input
                  value={name}
                  onChange={(e) =>
                    setName(
                      e.target.value
                    )
                  }
                  style={inputStyle}
                />
              </label>

              <AcademyInfo instructorId={profile.id}/><ServiceRegionPicker value={area} onChange={setArea} disabled={saving} />
            </div>
          </section>

          <section>
            <h3>
              전문 연수 분야
            </h3>

            <div
              style={{
                display: 'flex',
                gap: 8,
                flexWrap: 'wrap',
                marginTop: 14,
              }}
            >
              {specialtyOptions.map(
                (item) => {
                  const selected =
                    specialties.includes(
                      item
                    )

                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        toggleSpecialty(
                          item
                        )
                      }
                      style={{
                        padding:
                          '9px 13px',
                        borderRadius: 20,

                        border: selected
                          ? '1px solid #ff4b12'
                          : '1px solid #ddd',

                        background:
                          selected
                            ? '#fff0e9'
                            : '#fff',

                        cursor:
                          'pointer',
                      }}
                    >
                      {selected && <span aria-hidden="true">✓ </span>}{item}
                    </button>
                  )
                }
              )}
            </div>
          </section>

          <section>
            <h3>자격 정보</h3>

            <div
              style={{
                display: 'flex',
                gap: 8,
                flexWrap: 'wrap',
                marginTop: 14,
              }}
            >
              {licenseOptions.map(
                (item) => {
                  const selected =
                    licenses.includes(
                      item
                    )

                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        toggleLicense(
                          item
                        )
                      }
                      style={{
                        padding:
                          '9px 13px',
                        borderRadius: 20,

                        border: selected
                          ? '1px solid #ff4b12'
                          : '1px solid #ddd',

                        background:
                          selected
                            ? '#fff0e9'
                            : '#fff',

                        cursor:
                          'pointer',
                      }}
                    >
                      {selected && <span aria-hidden="true">✓ </span>}{item}
                    </button>
                  )
                }
              )}
            </div>

            <p className="helper">교육 가능 종별만 선택해주세요. 운전면허번호, 자격증 번호나 신분증 이미지는 입력하지 마세요. 기존 확인 자료의 정정은 고객센터로 문의하세요.</p>
          </section>

          <section>
            <h3>교육차량</h3>

            <div
              style={{
                display: 'grid',
                gap: 18,
                marginTop: 16,
              }}
            >
              <label>
                <div
                  style={{
                    fontWeight: 700,
                    marginBottom: 8,
                  }}
                >
                  차량
                </div>

                <input
                  value={vehicle}
                  onChange={(e) =>
                    setVehicle(
                      e.target.value
                    )
                  }
                  style={inputStyle}
                />
              </label>

              <label>
                <div
                  style={{
                    fontWeight: 700,
                    marginBottom: 8,
                  }}
                >
                  차량 연식
                </div>

                <input
                  type="number"
                  min="1990"
                  max="2100"
                  value={vehicleYear}
                  onChange={(e) =>
                    setVehicleYear(
                      e.target.value
                    )
                  }
                  style={inputStyle}
                />
              </label>

              <label>
                <div
                  style={{
                    fontWeight: 700,
                    marginBottom: 8,
                  }}
                >
                  변속기
                </div>

                <select
                  value={transmission}
                  onChange={(e) =>
                    setTransmission(
                      e.target.value
                    )
                  }
                  style={inputStyle}
                >
                  <option value="자동">
                    자동
                  </option>

                  <option value="수동">
                    수동
                  </option>
                </select>
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <input
                  type="checkbox"
                  checked={dualBrake}
                  onChange={(e) =>
                    setDualBrake(
                      e.target.checked
                    )
                  }
                />

                교육용 보조브레이크 장착
              </label>

              {insuranceVerified === null ? <p role="status">{saving ? '보험 확인 상태를 조회하고 있습니다.' : '현재 보험 확인 상태를 확인할 수 없습니다.'}</p> : <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <input
                  type="checkbox"
                  checked={
                    insuranceVerified
                  }
                  disabled
                  readOnly
                />

                운전연수 관련 보험 확인 (운영자 검토 후 반영)
              </label>}
            </div>
          </section>

          <section>
            <h3>교관 소개</h3>

            <textarea
              aria-label="교관 소개"
              value={intro}
              onChange={(e) =>
                setIntro(
                  e.target.value
                )
              }
              rows={6}
              style={{
                ...inputStyle,
                marginTop: 14,
                resize: 'vertical',
              }}
            />
          </section>

        </fieldset>
      </div>
    </main>
  )
}
