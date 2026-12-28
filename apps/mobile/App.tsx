import './global.css';
import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { NovoChecklistScreen } from './src/screens/NovoChecklistScreen';
import { ExecucaoChecklistScreen } from './src/screens/ExecucaoChecklistScreen';

type MobileRoute =
  | { name: 'dashboard' }
  | { name: 'novo' }
  | { name: 'execucao'; codChecklist: number };

export default function App() {
  const [route, setRoute] = useState<MobileRoute>({ name: 'dashboard' });

  return (
    <SafeAreaProvider>
      <SafeAreaView className="flex-1 bg-light-surface-container-lowest" edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        {route.name === 'dashboard' && (
          <DashboardScreen
            onNavigateNovo={() => setRoute({ name: 'novo' })}
            onNavigateExecucao={(codChecklist) =>
              setRoute({ name: 'execucao', codChecklist })
            }
          />
        )}
        {route.name === 'novo' && (
          <NovoChecklistScreen
            onBack={() => setRoute({ name: 'dashboard' })}
            onChecklistCreated={(codChecklist) =>
              setRoute({ name: 'execucao', codChecklist })
            }
          />
        )}
        {route.name === 'execucao' && (
          <ExecucaoChecklistScreen
            codChecklist={route.codChecklist}
            onBack={() => setRoute({ name: 'dashboard' })}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
