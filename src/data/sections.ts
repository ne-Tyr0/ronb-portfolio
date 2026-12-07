// The five sections in page order. The contents list and the navigation bar both read this.
export const sections = [
  { n: '01', title: 'Missions', note: '3 on file', id: 'missions' },
  { n: '02', title: 'Logbook', note: '[PLACEHOLDER] entries', id: 'logbook' },
  { n: '03', title: 'Experiments', note: '3 trays', id: 'experiments' },
  { n: '04', title: 'Profile', note: 'Crew card', id: 'profile' },
  { n: '05', title: 'Transmit', note: 'Contact', id: 'transmit' },
] as const;
