import React, { useState } from 'react';
import { Link } from 'react-router-dom';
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


const Register = () => {

  return (
    <MDBContainer className="p-3 my-5 d-flex flex-column w-50 login">

      <MDBTabsContent>

        <div className="text-center mb-3">
          <p>Sign up:</p>

        </div>

        <MDBInput wrapperClass='mb-4' label='First Name' id='form1' type='text' />
        <MDBInput wrapperClass='mb-4' label='Last Name' id='form1' type='text' />
        <MDBInput wrapperClass='mb-4' label='Email' id='form1' type='email' />
        <MDBInput wrapperClass='mb-4' label='Password' id='form1' type='password' />
        <MDBInput wrapperClass='mb-4' label='Confirm Password' id='form1' type='password' />

        <MDBBtn className="mb-4 w-100 button">Sign up</MDBBtn>
        <p className="text-center">Already a member?<span> </span>
          <Link to="/aupaircentral/login" className='register'> Login </Link>
        </p>
        <p className="text-center">
          <Link to="/aupaircentral/"> Back to Home </Link>
        </p>

      </MDBTabsContent>

    </MDBContainer>
  );
}

export default Register;