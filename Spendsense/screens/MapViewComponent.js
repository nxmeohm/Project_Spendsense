import React from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

export default function MapViewComponent({ mapRegion, handleMapPress, selectedPlaceForMap }) {
  // บนมือถือจะใช้ react-native-maps ตามปกติ
  return (
    <MapView
      style={StyleSheet.absoluteFillObject}
      region={mapRegion}
      showsUserLocation={true}
      showsMyLocationButton={false}
      onPress={handleMapPress}
      onPoiClick={handleMapPress}>
      {selectedPlaceForMap && (
        <Marker
          coordinate={{
            latitude: parseFloat(selectedPlaceForMap.lat),
            longitude: parseFloat(selectedPlaceForMap.lon),
          }}
          title={selectedPlaceForMap.name}
          description={selectedPlaceForMap.display_name}
        />
      )}
    </MapView>
  );
}