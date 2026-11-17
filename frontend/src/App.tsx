import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ProtoBar } from './components/ProtoBar'
import { Login } from './pages/Login'
import { ClassMaterials } from './pages/ClassMaterials'
import { PublishMaterials } from './pages/PublishMaterials'
import { AccountManagement } from './pages/AccountManagement'

function App() {
  return (
    <BrowserRouter>
      <ProtoBar />
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/class-materials" element={<ClassMaterials />} />
        <Route path="/publish-materials" element={<PublishMaterials />} />
        <Route path="/account-management" element={<AccountManagement />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
