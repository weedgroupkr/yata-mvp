// Outbound only. Korea's incoming exchange list does not determine another authority's rules.
export type Language = 'ko' | 'en'
type Copy = Record<Language, string>
type Source = { title: Copy; href: string }
type Destination = {
  id: string
  name: Copy
  rule: Copy
  action: Copy
  sources: Source[]
}

function pair(ko: string, en: string): Copy { return { ko, en } }
function source(ko: string, en: string, href: string): Source { return { title: pair(ko, en), href } }

export const abroadReview = pair('2026년 12월 28일', '28 December 2026')

export const resources = {
  history: source('정부24 운전경력증명서 발급', 'Driving record from Gov.kr (Korean)', 'https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=13200000049'),
  missions: source('외교부 재외공관 찾기', 'Find a Korean embassy or consulate (Korean)', 'https://www.mofa.go.kr/www/pgm/m_4179/uss/emblgbd/emblgbdAdres.do'),
  idp: source('국제운전면허증 발급과 사용', 'International Driving Permit (Korean)', 'https://www.safedriving.or.kr/diGuide/selectDiGuide10.do?menuCode=MN-PO-1215'),
  card: source('영문운전면허증 인정 지역', 'Korean license with English text (Korean)', 'https://www.safedriving.or.kr/diGuide/selectDiGuide20.do?menuCd=MN-PO-1219'),
}

export const destinations: Destination[] = [
  {
    id: 'germany',
    name: pair('독일', 'Germany'),
    rule: pair('한국 1·2종 보통은 독일 B종으로 교환할 때 필기와 실기가 면제됩니다. 일반적으로 독일에 거주지를 정한 뒤 6개월이 지나면 계속 운전하려면 독일 면허가 필요합니다.',
      'Korean Class 1 or 2 ordinary licenses can be exchanged for German Class B without theory or driving tests. You generally need a German license to keep driving six months after establishing normal residence.'),
    action: pair('주소지 면허청에 예약하세요. 베를린은 여권, 사진, 거주등록증, 한국 면허증 원본과 사본, 독일어 번역 인증문을 준비합니다. 다른 도시는 관할청에 번역 요건을 확인하세요.',
      'Book with your local licensing office. In Berlin, prepare your passport, photo, registration certificate, original license, a copy and a certified German translation. Check translation rules in your own city.'),
    sources: [
      source('독일 운전면허령 별표 11', 'German license rules, Annex 11 (German)', 'https://www.gesetze-im-internet.de/fev_2010/anlage_11.html'),
      source('주독일 대사관 교환 안내', 'Korean Embassy in Germany (Korean)', 'https://de.mofa.go.kr/de-ko/brd/m_7220/view.do?seq=1319334'),
    ],
  },
  {
    id: 'washington',
    name: pair('미국 · 워싱턴주', 'USA · Washington State'),
    rule: pair('유효한 한국 면허를 가진 만 18세 이상은 필기와 주행시험이 면제됩니다. 전입 후 30일 안에 워싱턴주 면허를 받으세요.',
      'With a valid Korean license, drivers aged 18 or over are exempt from the knowledge and driving tests. Get your state license within 30 days of moving.'),
    action: pair('신분과 거주지 증빙을 준비해 주 면허국(DOL)에 신청하세요. 만 25세 미만이면 첫 면허 신청자 대상 온라인 안전교육이 교환 신청에도 적용되는지 확인하세요.',
      'Check the Department of Licensing (DOL) list for proof of identity and residence. If you are under 25, ask whether the online safety course for first-time applicants applies to your transfer.'),
    sources: [
      source('워싱턴주 시험 요건', 'Washington DOL test rules', 'https://dol.wa.gov/driver-licenses-and-permits/driver-training-and-testing/do-i-need-take-test'),
      source('전입자 신청 절차', 'New resident application', 'https://dol.wa.gov/moving-washington/get-driver-license'),
    ],
  },
  {
    id: 'california',
    name: pair('미국 · 캘리포니아주', 'USA · California'),
    rule: pair('한국 면허가 있어도 필기와 주행시험을 치릅니다. 운전하려면 거주자가 된 날부터 10일 이내에 캘리포니아 면허가 필요하므로 미리 일정을 확인하세요.',
      'A Korean license holder must take both knowledge and driving tests. California requires drivers to get a state license within 10 days of becoming a resident. Check appointment availability early.'),
    action: pair('차량관리국(DMV)에 신청하고 신분·거주 증빙과 시력검사를 준비하세요. 주행시험을 보러 갈 때와 돌아올 때 모두 동행 운전자가 필요합니다.',
      'Apply with the DMV, prepare identity and residency documents and take a vision test. Arrange for an accompanying driver both to and from your driving test.'),
    sources: [
      source('캘리포니아 DMV 외국 면허 신청 절차', 'California DMV application steps', 'https://www.dmv.ca.gov/portal/driver-licenses-identification-cards/driver-licenses-dl/'),
      source('신규 거주자 요건 (PDF)', 'New resident rules (PDF)', 'https://www.dmv.ca.gov/portal/file/fast-facts-5-requirements-for-a-california-drivers-license/'),
    ],
  },
  {
    id: 'texas',
    name: pair('미국 · 텍사스주', 'USA · Texas'),
    rule: pair('성인이 유효한 한국 면허증을 반납하면 필기와 실기시험을 면제받을 수 있습니다. 원본을 계속 보유하려면 두 시험을 모두 치러야 합니다.',
      'Adults who surrender a valid Korean license can qualify for a waiver of the knowledge and skills tests. If you keep your Korean license, you must take both tests.'),
    action: pair('전입 후 최대 90일의 운전 허용 기간을 확인하고 공공안전국(DPS)에 예약하세요. 댈러스 출장소에 따르면 국·영문 겸용 면허증은 영사관 방문을 생략할 수 있습니다. 국문 전용이면 출국 전 번역공증 절차를 확인하세요.',
      'Check the driving period of up to 90 days after moving and book with DPS. The Dallas consulate says bilingual Korean cards can skip the consular visit. For a Korean-only card, check translation certification before leaving.'),
    sources: [
      source('텍사스 주정부 면허 신청', 'Texas.gov license applications', 'https://www.texas.gov/licenses-ids-vehicles/driver-licenses-ids-records'),
      source('댈러스 출장소 구비서류', 'Korean Consulate in Dallas (Korean)', 'https://overseas.mofa.go.kr/us-dallas-ko/brd/m_24503/view.do?page=1&seq=3'),
    ],
  },
  {
    id: 'singapore',
    name: pair('싱가포르', 'Singapore'),
    rule: pair('유효한 한국 면허와 현지 기초이론시험(BTT) 합격이 필요합니다. 체류 자격과 운전할 차량에 따라 받을 수 있는 면허와 실기시험 요건이 달라집니다.',
      'You need a valid Korean license and a pass in Singapore’s Basic Theory Test (BTT). Your immigration status and the vehicle you intend to drive can affect your license class and practical test requirements.'),
    action: pair('교통경찰의 온라인 사전 심사를 마치세요. 대상자에게 예약 링크가 발송됩니다. 신분증, 면허증, 한국 거주 증빙 등의 원본과 사본을 준비하세요.',
      'Complete the Traffic Police pre-assessment online. Eligible applicants receive a booking link. Prepare originals and copies of your ID, license and proof of residence in Korea.'),
    sources: [
      source('싱가포르 경찰 교환 기준', 'Singapore Police conversion rules', 'https://www.police.gov.sg/knowledge-hub/traffic/traffic-matters/singapore-driving-licence'),
      source('사전 심사와 예약', 'Pre-assessment and booking', 'https://www.police.gov.sg/E-Services/Book-Appointment-to-Convert-Foreign-Driving-Licence'),
    ],
  },
  {
    id: 'great-britain',
    name: pair('영국 · 그레이트브리튼', 'UK · Great Britain'),
    rule: pair('잉글랜드·스코틀랜드·웨일스 거주자는 영국 정부의 교환 자격 조회에서 거주지와 실제 시험에 합격한 국가를 입력하세요. 북아일랜드는 별도 절차가 있습니다.',
      'In England, Scotland or Wales, use the GOV.UK checker with your place of residence and the country where you passed the test. Northern Ireland has a separate procedure.'),
    action: pair('영문 겸용 면허증도 주영국 대사관의 번역본 확인서가 필요합니다. 대사관은 비자를 받아 처음 입국한 날부터 5년이 지나면 확인서를 발급하지 않습니다. 비자 요건과 면허청(DVLA)의 185일 거주 심사 기준도 확인하세요.',
      'The Korean Embassy requires a translation confirmation even for bilingual cards. It stops issuing confirmations five years after your first entry on a visa. Check the visa requirements and the DVLA’s 185-day residence rule.'),
    sources: [
      source('영국 정부 교환 자격 조회', 'GOV.UK exchange checker', 'https://www.gov.uk/exchange-nongb-driving-licence'),
      source('주영국 대사관 확인서 발급', 'Embassy certificate requirements (Korean)', 'https://overseas.mofa.go.kr/gb-ko/brd/m_8377/view.do?seq=1249443'),
      source('영문 겸용 면허증 관련 안내', 'Bilingual cards FAQ (Korean)', 'https://overseas.mofa.go.kr/gb-ko/brd/m_8377/view.do?seq=1125562'),
    ],
  },
  {
    id: 'tokyo',
    name: pair('일본 · 도쿄도', 'Japan · Tokyo'),
    rule: pair('한국 면허는 지식·기능 확인이 면제됩니다. 면허 취득 뒤 한국에 합산 3개월 이상 체류한 사실을 입증해야 합니다.',
      'A Korean license qualifies for exemption from the knowledge and skills checks. Show that you spent at least three months in total in Korea after obtaining it.'),
    action: pair('도쿄 주소지 관할 시험장에 예약하세요. 유효한 면허증과 인정되는 일본어 번역문, 주소 증빙을 준비하세요. 한국 국적자는 대사관 발급 운전면허·출입국 증명 서류도 확인하세요.',
      'Reserve a slot for your Tokyo address. Prepare a valid license, an accepted Japanese translation and proof of address. Korean nationals should also check the embassy-issued license and entry/exit certificates on the country list.'),
    sources: [
      source('도쿄 경시청 예약과 서류', 'Tokyo police appointments (Japanese)', 'https://www.keishicho.metro.tokyo.lg.jp/menkyo/menkyo/kokugai/kokugai05.html'),
      source('국가별 추가 서류 (영문 PDF)', 'Country-specific documents (PDF)', 'https://www.keishicho.metro.tokyo.lg.jp/menkyo/menkyo/kokugai/kokugai05.files/kunibetu.eg.pdf'),
      source('주일본 대사관 번역공증', 'Korean Embassy in Japan (Korean)', 'https://www.mofa.go.kr/jp-ko/wpge/m_1162/contents.do'),
    ],
  },
  {
    id: 'british-columbia',
    name: pair('캐나다 · 브리티시컬럼비아주', 'Canada · British Columbia'),
    rule: pair('일반 신규 거주자의 면허 전환 기한은 이주 후 90일입니다. 연습면허를 제외한 정식 운전 경력 2년을 증명하지 못하면 단계별 면허 제도가 적용될 수 있습니다.',
      'New residents generally have 90 days after moving to switch licenses. You may enter graduated licensing if you cannot prove at least two years of full, non-learner driving experience.'),
    action: pair('ICBC에 면허 교환을 예약하고 최초 취득일 증빙과 한국 면허증 반납을 준비하세요. 번역을 요청받으면 ICBC가 승인한 번역사를 이용하세요.',
      'Book a transfer with ICBC. Bring proof of your first licensing date and be ready to surrender your Korean license. Use an ICBC-approved translator if ICBC requires a translation.'),
    sources: [
      source('ICBC 해외 전입 안내', 'ICBC transfer rules', 'https://www.icbc.com/driver-licensing/moving-bc/moving-from-another-country'),
      source('주밴쿠버 총영사관 안내', 'Korean Consulate in Vancouver (Korean)', 'https://overseas.mofa.go.kr/ca-vancouver-ko/brd/m_4603/view.do?seq=1315674'),
    ],
  },
  {
    id: 'ontario',
    name: pair('캐나다 · 온타리오주', 'Canada · Ontario'),
    rule: pair('전입 후 한국 면허로 운전할 수 있는 기간은 60일입니다. 인정받은 승용차 운전 경력이 2년 미만이면 정식 G 대신 단계별 면허인 G2를 받을 수 있습니다.',
      'You can drive on a valid Korean license for 60 days after moving. With less than two years of accepted car driving experience, you may qualify for a G2 license and need further steps for a full G.'),
    action: pair('DriveTest에 신분증, 반납할 한국 면허증과 경력 증빙을 준비하세요. 번역이 필요하다면 주 교통부 승인 번역사나 한국 영사관의 영어 또는 프랑스어 번역을 준비하세요.',
      'Take ID, your Korean license for surrender and evidence of driving experience to DriveTest. If a translation is needed, obtain one in English or French from an approved translator or the Korean consulate.'),
    sources: [
      source('온타리오주 교환 기준', 'Ontario exchange rules', 'https://www.ontario.ca/page/exchange-out-province-drivers-licence'),
      source('주토론토 총영사관 준비물', 'Korean Consulate in Toronto (Korean)', 'https://overseas.mofa.go.kr/ca-toronto-ko/brd/m_5391/view.do?seq=1012471'),
    ],
  },
  {
    id: 'nsw',
    name: pair('호주 · 뉴사우스웨일스주', 'Australia · New South Wales'),
    rule: pair('NSW주에서는 2026년 2월 1일부터 12월 31일까지 한국 면허 소지자도 원칙적으로 필기·주행시험 대상입니다. 2027년 1월 1일부터 한국이 면제 대상 목록에 포함됩니다. 신청일과 면허 상태에 따른 예외를 확인하세요.',
      'From 1 February through 31 December 2026, NSW generally requires knowledge and driving tests for Korean licenses. Its published exemption list includes South Korea from 1 January 2027. Check exceptions for your application date and license status.'),
    action: pair('호주 시민권자와 영주권자는 일반적으로 3개월 이내에 전환해야 계속 운전할 수 있습니다. 임시 체류자는 별도 기한을 확인하세요. 영문 표기가 없으면 NSW가 인정하는 번역 원본을 준비하세요.',
      'Australian citizens and permanent residents generally have three months to transfer to keep driving. Temporary visitors have separate limits. Bring an original approved translation if your license is not in English.'),
    sources: [
      source('NSW주 시험 면제 시행일', 'NSW test exemption dates', 'https://www.nsw.gov.au/driving-boating-and-transport/driver-and-rider-licences/visiting-moving-nsw/moving-overseas-licence/test-exemptions'),
      source('Service NSW 전환 절차', 'Service NSW transfer process', 'https://www.service.nsw.gov.au/transaction/transfer-an-overseas-driver-licence'),
    ],
  },
]

export const otherDestination: Destination = {
  id: 'other',
  name: pair('그 밖의 국가·지역', 'Another destination'),
  rule: pair('거주할 지역의 면허 발급기관에 한국 면허 교환 가능 여부와 시험 면제 범위를 물어보세요. 목록에 없는 지역에서도 교환이 가능할 수 있습니다.',
    'Ask the licensing authority where you will live whether it accepts Korean licenses and which tests it requires. Your destination may allow an exchange even if it is not listed here.'),
  action: pair('재외공관의 영사·운전면허 안내에서 번역과 확인서 발급 방법을 찾으세요. 아래 질문을 현지 면허기관에 보내면 기한과 서류를 함께 확인할 수 있습니다.',
    'Check consular guidance on translations and certificates. Use the questions below to confirm deadlines and documents directly with the local licensing authority.'),
  sources: [resources.missions],
}

export function findDestination(id: string) {
  return id === otherDestination.id ? otherDestination : destinations.find(place => place.id === id)
}
