import React, { useState } from 'react';

export default function Login({ onLogin } : { onLogin:(email:string)=>void }){
  const [email, setEmail] = useState('');
  const [pwd, setPwd] = useState('');
  const [err, setErr] = useState('');

  const submit = (e:React.FormEvent)=>{
    e.preventDefault();
    if(pwd.length < 4){ setErr('Password too short'); return; }
    onLogin(email || 'admin@example.com');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-blue-600 to-indigo-600 px-4">
      <form onSubmit={submit} className="max-w-md w-full bg-white rounded-lg shadow p-8">
        <h2 className="text-2xl font-bold mb-4">Login to PharmaTrace AI</h2>
        {err && <div className="mb-3 p-2 bg-red-50 text-red-700 rounded">{err}</div>}
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-slate-700">Email</label>
            <input value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 block w-full border rounded px-3 py-2" />
          </div>
          <div>
            <label className="block text-sm text-slate-700">Password</label>
            <input type="password" value={pwd} onChange={e=>setPwd(e.target.value)} className="mt-1 block w-full border rounded px-3 py-2" />
          </div>
          <div>
            <button className="w-full bg-blue-600 text-white py-2 rounded">Login</button>
          </div>
        </div>
      </form>
    </div>
  );
}
