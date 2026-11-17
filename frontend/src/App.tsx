import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ProtoBar } from './components/ProtoBar'
import { Login } from './pages/Login'
import { SetPassword } from './pages/SetPassword'
import { MyClasses } from './pages/MyClasses'
import { ClassDetail } from './pages/ClassDetail'
import { Accounts } from './pages/Accounts'

function App() {
  return (
    <BrowserRouter>
      <ProtoBar />
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/set-password" element={<SetPassword />} />
        <Route path="/my-classes" element={<MyClasses />} />
        <Route path="/class/:classId" element={<ClassDetail />} />
        <Route path="/accounts" element={<Accounts />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
