export const DEMO_DATA_META = {
  projectName: 'AIET Smart Campus Navigation System',
  institution: "Alva's Institute of Engineering and Technology",
  campus: 'Shobhavana Campus, Mijar, Moodbidri',
  status: 'Demonstration Data — Pending Physical Campus Survey',
  disclaimer:
    'All coordinates, indoor SVG floor layouts, room numbers, and distances in this foundation build are demonstration placeholders designed to be replaced after the official campus GIS survey.',
  /** Approximate regional center near Mijar, Moodbidri for Leaflet demo canvas */
  demoCampusCenter: {
    lat: 13.0218,
    lng: 74.9625,
    zoom: 17,
  },
} as const;
