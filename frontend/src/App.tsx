import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Upload from './pages/Upload';
import GraphExplorer from './pages/GraphExplorer';
import Alerts from './pages/Alerts';
import Sidebar from './components/Sidebar';

export default function App(){
  const [user, setUser] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(()=>{
    const u = localStorage.getItem('ph_user');
    if(u) setUser(u);
  },[]);

  const login = (email:string)=>{
    setUser(email); localStorage.setItem('ph_user', email); navigate('/');
  };
  const logout = ()=>{ setUser(null); localStorage.removeItem('ph_user'); navigate('/login'); };

  return (
    <div className="min-h-screen flex">
      <Sidebar user={user} onLogout={logout} />
      <main className="flex-1 p-6">
        <Routes>
          <Route path="/login" element={<Login onLogin={login} />} />
          <Route path="/" element={user ? <Dashboard /> : <Navigate to="/login" />} />
          <Route path="/upload" element={user ? <Upload /> : <Navigate to="/login" />} />
          <Route path="/graph" element={user ? <GraphExplorer /> : <Navigate to="/login" />} />
          <Route path="/alerts" element={user ? <Alerts /> : <Navigate to="/login" />} />
        </Routes>
      </main>
    </div>
  );
}
