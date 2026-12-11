import { Navigate, Outlet, type RouteObject } from 'react-router';
import { BoxScreen } from './screens/BoxScreen';
import { DexScreen } from './screens/DexScreen';
import { DiceScreen } from './screens/DiceScreen';
import { GmScreen } from './screens/GmScreen';
import { DeviceShell } from './shell/DeviceShell';

export const routes: RouteObject[] = [
  {
    path: '/',
    element: (
      <DeviceShell>
        <Outlet />
      </DeviceShell>
    ),
    children: [
      { index: true, element: <Navigate to="/dex" replace /> },
      { path: 'dex', element: <DexScreen /> },
      { path: 'box', element: <BoxScreen /> },
      { path: 'dice', element: <DiceScreen /> },
      { path: 'gm', element: <GmScreen /> },
      { path: '*', element: <Navigate to="/dex" replace /> },
    ],
  },
];
