import { WorkspaceProvider } from './context/WorkspaceContext';
import { DocumentProvider } from './context/DocumentContext';
import { RAGProvider } from './context/RAGContext';
import { ChatProvider } from './context/ChatContext';
import { BrowserProvider } from './context/BrowserContext';
import { AudioProvider } from './context/AudioContext';
import { TaskProvider } from './context/TaskContext';
import { MainLayout } from './components/layout/MainLayout';
import { AuthGateModal } from './components/common/AuthGateModal';

export default function App() {
  return (
    <WorkspaceProvider>
      <AudioProvider>
        <DocumentProvider>
          <TaskProvider>
            <BrowserProvider>
              <RAGProvider>
                <ChatProvider>
                  <AuthGateModal />
                  <MainLayout />
                </ChatProvider>
              </RAGProvider>
            </BrowserProvider>
          </TaskProvider>
        </DocumentProvider>
      </AudioProvider>
    </WorkspaceProvider>
  );
}
