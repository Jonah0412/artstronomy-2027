// Exact strings from the programme. Source spellings are kept on purpose.
export const PROGRAMME = [
  { day: 1, date: '2026-12-18', label: 'Fri 18 Dec', items: [
    ['10:45 A.M.', 'Guest Arrival'],
    ['11:00 A.M.', 'Merchandise Booth Open', { ongoing: true }],
    ['11:15 A.M.', 'Opening Ceremony', { rare: true }],
    ['12:00 P.M.', "Lecturer's Marking Session"],
    ['3:00 P.M.', 'Networking'],
    ['4:00 P.M.', 'Student Sharing Session'],
    ['6:00 P.M.', 'Group Photo'],
    ['7:45 P.M.', 'Closing for Day 1'],
    ['8:00 P.M.', 'End of Day 1'] ] },
  { day: 2, date: '2026-12-19', label: 'Sat 19 Dec', items: [
    ['11:00 A.M.', 'Guest Arrival'],
    ['11:30 A.M.', 'Talk Session by Mr Elvis', { rare: true, talk: 'Fleak Movie: Behind the Scenes' }],
    ['12:30 P.M.', 'QNA Session'],
    // TODO(content): confirm spelling "Astrophotography"
    ['2:00 P.M.', 'Talk Session by Mr Qua', { rare: true, talk: 'Astrophotohraphy & Astronomy' }],
    ['3:00 P.M.', 'Networking'],
    ['6:00 P.M.', 'Group Photo'],
    ['7:45 P.M.', 'Closing for Day 2'],
    ['8:00 P.M.', 'End of Day 2'] ] },
  { day: 3, date: '2026-12-20', label: 'Sun 20 Dec', items: [
    ['11:00 A.M.', 'Guest Arrival'],
    ['3:00 P.M.', 'Talk Session by Mr Eugene Foo', { rare: true, talk: 'Just Play! - Let Wonder Work' }],
    ['5:00 P.M.', 'Networking'],
    ['5:30 P.M.', 'Student Sharing Session'],
    ['6:00 P.M.', 'Group Photo'],
    ['7:45 P.M.', 'Closing for Day 3'],
    ['8:00 P.M.', 'Packing and Dismantling'] ] },
];
