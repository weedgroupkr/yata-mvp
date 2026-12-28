// KoROAD and Korean National Police Agency Notice 2026-6. Review together with
// the English guide when the recognition list, fees or question bank change.
export const reviewed = '28 December 2026'

export const links = {
  first: 'https://www.safedriving.or.kr/enGuide/selectEnGuide01.do',
  registration: 'https://www.easylaw.go.kr/CSP/csp7/intlLifeLawDetail/getIntlLifeLawDetail.do?csmfldSeq=2496&lang=en',
  offices: 'https://www.safedriving.or.kr/enGuide/selectEnGuide21.do',
  exchange: 'https://www.safedriving.or.kr/enGuide/selectEnGuide22.do?language=en&menuCd=MN-EN-1110',
  requirements: 'https://www.safedriving.or.kr/diGuide/selectDiGuide05.do?menuCode=MN-PO-1213',
  exceptions: 'https://www.safedriving.or.kr/diGuide/selectDiGuide08.do',
  recognition: 'https://www.safedriving.or.kr/diGuide/selectDiGuide07Pop.do',
  police: 'https://www.law.go.kr/admRulInfoP.do?admRulSeq=2100000277080',
  retention: 'https://www.safedriving.or.kr/diGuide/selectDiGuide06Pop.do',
  movements: 'https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=12700000024&tp_seq=01',
  visitors: 'https://www.easylaw.go.kr/CSP/csp7/intlLifeLawDetail/getIntlLifeLawDetail.do?csmfldSeq=2332&itrfldNo=1&itritmNo=1&itrrlNo=1&lang=en',
  law: 'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1030973589',
  rentals: 'https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=140664',
  english: 'https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardEngInfo.do?bbscttSn=1958&menuCd=MN-PO-1152',
  pdf: 'https://www.koroad.or.kr/file/FileDown.do?atchFileId=FID00143758&fileSn=0',
} as const

// The English PDF has its own pagination. Each entry is the first question
// on that page, checked against the answer blocks in the 30 Nov 2026 edition.
const firstOnPage = [
  1, 5, 9, 13, 17, 21, 25, 27, 30, 34, 37, 40, 44, 48, 52, 56,
  58, 62, 65, 69, 73, 77, 81, 85, 89, 93, 96, 100, 104, 108, 112, 116,
  120, 124, 127, 130, 133, 137, 140, 144, 147, 150, 154, 158, 162, 165, 169, 173,
  177, 181, 185, 189, 193, 197, 200, 204, 208, 210, 213, 216, 220, 224, 227, 230,
  233, 236, 239, 242, 246, 249, 252, 255, 258, 259, 263, 267, 270, 274, 278, 282,
  285, 288, 291, 294, 298, 301, 305, 308, 311, 314, 318, 321, 325, 328, 331, 335,
  339, 342, 346, 350, 354, 358, 362, 366, 370, 374, 378, 382, 386, 389, 392, 396,
  399, 402, 405, 408, 411, 414, 418, 421, 425, 429, 433, 437, 441, 444, 447, 450,
  453, 457, 459, 463, 467, 469, 473, 476, 479, 482, 485, 488, 491, 495, 498, 501,
  504, 507, 510, 513, 516, 519, 522, 525, 528, 531, 534, 537, 540, 543, 547, 550,
  553, 556, 559, 563, 566, 569, 573, 577, 581, 584, 588, 592, 596, 600, 604, 608,
  612, 616, 620, 624, 628, 632, 635, 638, 641, 645, 649, 653, 657, 661, 665, 669,
  673, 677, 681, 683, 685, 687, 689, 691, 693, 695, 697, 699, 701, 703, 705, 707,
  709, 711, 713, 716, 718, 720, 721, 723, 725, 727, 729, 731, 733, 735, 737, 739,
  741, 743, 745, 747, 749, 751, 753, 755, 757, 759, 761, 763, 765, 767, 769, 771,
  772, 773, 775, 777, 779, 781, 783, 785, 787, 789, 791, 793, 795, 797, 799, 801,
  803, 805, 807, 809, 811, 813, 815, 817, 819, 821, 823, 825, 827, 829, 831, 833,
  836, 838, 840, 842, 844, 846, 848, 850, 852, 854, 856, 858, 860, 862, 864, 866,
  869, 871, 873, 875, 877, 881, 883, 886, 889, 891, 894, 895, 897, 899, 901, 903,
  905, 907, 910, 914, 917, 921, 924, 927, 930, 933, 936, 939, 942, 943, 947, 949,
  953, 956, 959, 960, 963, 966, 970, 974, 978, 982, 985, 989, 993, 997, 1000, 1003,
  1007, 1011, 1015, 1019, 1023, 1026, 1029, 1033, 1037, 1040, 1044, 1047, 1051, 1055, 1058, 1061,
  1064, 1067, 1071, 1074, 1078, 1082, 1086, 1089, 1092, 1096, 1099, 1102, 1106, 1110, 1114, 1118,
  1122, 1126, 1130, 1134,
]
export const englishBank = { date: '30 November 2026', count: 1136, pages: firstOnPage.length }
export function englishPage(value: string) {
  if (!/^\d{1,4}$/.test(value.trim())) return null
  const id = Number(value)
  if (id < 1 || id > englishBank.count) return null
  const next = firstOnPage.findIndex(n => n > id)
  return next < 0 ? firstOnPage.length : next
}
