import React from 'react';
import { View } from 'react-native';

export default function MapViewComponent({ mapRegion }) {
  // บนเว็บจะแสดงผลเป็น iframe ของ OpenStreetMap
  return (
    <View style={{ flex: 1, backgroundColor: '#e2e8f0' }}>
      <iframe
        title="web-map"
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${
          mapRegion.longitude - 0.005
        },${mapRegion.latitude - 0.005},${mapRegion.longitude + 0.005},${
          mapRegion.latitude + 0.005
        }&layer=mapnik&marker=${mapRegion.latitude},${mapRegion.longitude}`}
        style={{ width: '100%', height: '100%', border: 'none' }}
      />
    </View>
  );
}