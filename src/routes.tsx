import { Navigate, Outlet, type RouteObject } from 'react-router';
import { BackupScreen } from './backup/BackupScreen';
import { DexLayout } from './dex/DexLayout';
import { AbilityScreen } from './dex/screens/AbilityScreen';
import { AbilitySearchScreen } from './dex/screens/AbilitySearchScreen';
import { MoveScreen } from './dex/screens/MoveScreen';
import { MoveSearchScreen } from './dex/screens/MoveSearchScreen';
import { PokemonEntryScreen } from './dex/screens/PokemonEntryScreen';
import { PokemonSearchScreen } from './dex/screens/PokemonSearchScreen';
import { OptionsScreen } from './options/OptionsScreen';
import { BoxScreen } from './screens/BoxScreen';
import { TrainerSheetScreen } from './trainer/TrainerSheetScreen';
import { GmScreen } from './screens/GmScreen';
import { PokemonSheetScreen } from './sheet/PokemonSheetScreen';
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
      { path: 'box/backup', element: <BackupScreen /> },
      { path: 'box/trainer', element: <TrainerSheetScreen /> },
      { path: 'box/pokemon/:uid', element: <PokemonSheetScreen /> },
      { path: 'options', element: <OptionsScreen /> },
      { path: 'gm', element: <GmScreen /> },
      { path: '*', element: <Navigate to="/dex" replace /> },
    ],
  },
];
