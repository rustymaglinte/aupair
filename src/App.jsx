import React from 'react';
import {
  BrowserRouter as Router, Routes, Route, Link, createBrowserRouter,
  RouterProvider
} from 'react-router-dom';
import Register from './components/Register';
import Landing from './components/Landing';
import Login from './components/Login';
import Navigation from './components/Navigation';
import MissionAndVision from './components/MissionAndVision';
import "./App.css";


const App = () => {

  return (

    <Router>
    
      <Routes>
        <Route exact path="/aupaircentral" element={<Landing />} />
        <Route path="/aupaircentral/login" element={<Login />} />
        <Route path="/aupaircentral/register" element={<Register />} />
      </Routes>
    
    </Router>


  )
}

export default App;
