import { useState } from "react";
import heroImg from "./assets/hero.png";
import reactLogo from "./assets/react.svg";
import viteLogo from "./assets/vite.svg";
import "./App.css";
import Login from "./pages/Login/Login";
import CreatePassword from "./pages/Login/CreatePassword.jsx";
import RecuperePassword from "./pages/Login/RecuperePassword.jsx";
import GeneralVision from "./pages/GeneralVision/GeneralVision";
import TotalStudentsGeneral from "./pages/TotalStudents/TotalStudentsGeneral.jsx";
import TotalStudentsMath from "./pages/TotalStudents/TotalStudentsMath.jsx";
import TotalStudentsPortuguese from "./pages/TotalStudents/TotalStudentsPortuguese.jsx";
import Porcent75 from "./pages/Porcent75/Porcent75.jsx";
import GeneralReport from "./pages/GeneralReport/GeneralReport.jsx";
import ImportData from "./pages/ImportData/ImportData.jsx";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import NavBar from "./components/Nav/NavBar.jsx";
import StudentPage from "./pages/StudentPage/StudentPage.jsx";
import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute.jsx";

function App() {
  const location = useLocation()

  const rotasSemNav = ['/login', '/dadosaluno', '/criar-senha', '/recuperar-senha'];
  const mostrarNavBar = !rotasSemNav.includes(location.pathname);

  return (
    
    <div className='grid grid-rows-1 grid-flow-col h-screen p-0 m-0 bg-[var(--background-general)]'>
      {mostrarNavBar && 
        <div>
          <NavBar/>
        </div>}
      

      <div>
        <Routes>
          <Route path='/login' element={<Login/>}/>
          <Route path='/criar-senha' element={<CreatePassword />} />
          <Route path='/recuperar-senha' element={<RecuperePassword />} />

          {/* Aluno */}
          <Route 
            path='/dadosaluno' 
            element={
              <ProtectedRoute tipo='aluno'>
                <StudentPage/>
              </ProtectedRoute>
            }/>

          {/* Admin */}
          <Route 
            path='/visaogeral' 
            element={
              <ProtectedRoute tipo='admin'>
                <GeneralVision/>
              </ProtectedRoute>
            }/>

          <Route 
            path='/totalalunosgeral' 
            element={
              <ProtectedRoute tipo='admin'>
                <TotalStudentsGeneral/>
              </ProtectedRoute>
            }/>

          <Route 
            path='/totalalunosmatematica' 
            element={
              <ProtectedRoute tipo='admin'>
                <TotalStudentsMath/>
              </ProtectedRoute>
            }/>

          <Route 
            path='/totalalunosportugues' 
            element={
              <ProtectedRoute tipo='admin'>
                <TotalStudentsPortuguese/>
              </ProtectedRoute>
            }/>

          <Route 
            path='/75porcento' 
            element={
              <ProtectedRoute tipo='admin'>
                <Porcent75/>
              </ProtectedRoute>
            }/>

          <Route 
            path='/relatoriogeral' 
            element={
              <ProtectedRoute tipo='admin'>
                <GeneralReport/>
              </ProtectedRoute>
            }/>

          <Route 
            path='/importardados' 
            element={
              <ProtectedRoute tipo='admin'>
                <ImportData/>
              </ProtectedRoute>
            }/>

            {/* Qualquer outra rota vai para o login */}
          <Route path='*' element={<Navigate to='/login' replace />} />
        </Routes>
      </div>
    </div>
  )
}

export default App
