import React, { useState } from 'react';
import {
    MDBContainer,
    MDBTabs,
    MDBTabsItem,
    MDBTabsLink,
    MDBTabsContent,
    MDBTabsPane,
    MDBBtn,
    MDBIcon,
    MDBInput,
    MDBCheckbox
}
    from 'mdb-react-ui-kit';
import { Link } from 'react-router-dom';
import "./Login.css";

const Login = () => {

    return (
        <MDBContainer className="p-3 my-5 d-flex flex-column w-50 login">

            <MDBTabsContent>

                <div className="text-center mb-3">
                    <p>Sign in:</p>
                </div>

                <MDBInput wrapperClass='mb-4' label='Email address' id='form1' type='email' />
                <MDBInput wrapperClass='mb-4' label='Password' id='form2' type='password' />

                <MDBBtn className="mb-4 w-100 button">Sign in</MDBBtn>
                <p className="text-center">Not a member?                   
                    <Link to="/aupaircentral/register" className="register"> Register </Link>
                </p>
                <p className="text-center">
                    <Link to="/aupaircentral/"> Back to Home </Link>
                </p>

            </MDBTabsContent>

        </MDBContainer>
    );
}

export default Login;