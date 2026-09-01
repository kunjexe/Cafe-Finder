import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import MapScreen from '../screens/MapScreen';
import DetailScreen from '../screens/DetailScreen';
import type { RootStackParamList } from '../types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Map">
        <Stack.Screen name="Map" component={MapScreen} options={{ title: 'Cafe Finder' }} />
        <Stack.Screen name="Detail" component={DetailScreen} options={{ title: 'Cafe Details' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
