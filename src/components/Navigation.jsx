import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import Container from 'react-bootstrap/Container';
import Nav from 'react-bootstrap/Nav';
import Navbar from 'react-bootstrap/Navbar';
import Offcanvas from 'react-bootstrap/Offcanvas';
import "./Navigation.css"

const NAV_ITEMS = [
  { to: '/', label: 'HOME', end: true },
  { to: '/login', label: 'LOGIN' },
  { to: '/register', label: 'REGISTER' },
];

const Navigation = () => {
  const [showOffcanvas, setShowOffcanvas] = useState(false);
  const closeOffcanvas = () => setShowOffcanvas(false);

  return (
    <Navbar expand="md" className="custom-navbar" fixed="top">
      <Container fluid className="nav-class">
        <Navbar.Brand as={Link} to="/" className="custom-navbrand">Au Pair Central</Navbar.Brand>
        <Navbar.Toggle
          aria-controls="offcanvasNavbar"
          onClick={() => setShowOffcanvas(!showOffcanvas)}
        />
        <Navbar.Offcanvas
          id="offcanvasNavbar"
          aria-labelledby="offcanvasNavbarLabel"
          placement="end"
          show={showOffcanvas}
          onHide={closeOffcanvas}
        >
          <Offcanvas.Header closeButton>
            <Offcanvas.Title id="offcanvasNavbarLabel" className="off-canvass">
              Au Pair Central
            </Offcanvas.Title>
          </Offcanvas.Header>
          <Offcanvas.Body>
            <Nav className="justify-content-end flex-grow-1 pe-3">
              {NAV_ITEMS.map(({ to, label, end }) => (
                <Nav.Link key={to} as={NavLink} to={to} end={end} className="links" onClick={closeOffcanvas}>
                  {label}
                </Nav.Link>
              ))}
            </Nav>
          </Offcanvas.Body>
        </Navbar.Offcanvas>
      </Container>
    </Navbar>
  );
}

export default Navigation;
