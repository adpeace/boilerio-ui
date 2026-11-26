import React from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import App from './App';
import { GoogleOAuthProvider } from '@react-oauth/google';

ReactDOM.render(
    <GoogleOAuthProvider clientId='752350466610-gce0q11es3ap63hg0vn42p84p184pf0g.apps.googleusercontent.com'>
        <App />
    </GoogleOAuthProvider>,
    document.getElementById('root'));
