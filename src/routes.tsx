import { Navigate, Outlet, ScrollRestoration, type RouteObject } from 'react-router';
import { DexLayout } from './dex/DexLayout';
import { AbilityScreen } from './dex/screens/AbilityScreen';
import { AbilitySearchScreen } from './dex/screens/AbilitySearchScreen';
import { MoveScreen } from './dex/screens/MoveScreen';
import { MoveSearchScreen } from './dex/screens/MoveSearchScreen';
import { PokemonEntryScreen } from './dex/screens/PokemonEntryScreen';
import { PokemonSearchScreen } from './dex/screens/PokemonSearchScreen';
import { BoxScreen } from './screens/BoxScreen';
import { DiceScreen } from './screens/DiceScreen';
import { GmScreen } from './screens/GmScreen';
import { DeviceShell } from './shell/DeviceShell';

export const routes: RouteObject[] = [
  {
    path: '/',
    element: (
      <DeviceShell>
        {/* New pages open at the top; Back restores the page's position. */}
        <ScrollRestoration getKey={(location) => location.pathname} />
        <Outlet />
      </DeviceShell>
    ),
    children: [
      { index: true, element: <Navigate to="/dex" replace /> },
      {
        path: 'dex',
        element: <DexLayout />,
        children: [
          { index: true, element: <PokemonSearchScreen /> },
          { path: 'pokemon/:file', element: <PokemonEntryScreen /> },
          { path: 'moves', element: <MoveSearchScreen /> },
          { path: 'moves/:id', element: <MoveScreen /> },
          { path: 'abilities', element: <AbilitySearchScreen /> },
          { path: 'abilities/:id', element: <AbilityScreen /> },
        ],
      },
      { path: 'box', element: <BoxScreen /> },
      { path: 'dice', element: <DiceScreen /> },
      { path: 'gm', element: <GmScreen /> },
      { path: '*', element: <Navigate to="/dex" replace /> },
    ],
  },
];
