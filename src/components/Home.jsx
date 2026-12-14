import { Container, Row, Col, Button } from "react-bootstrap";
import { Link } from "react-router-dom";

import "./Home.css";

// "Find Au Pair" is for host families and "Find Host" is for au pairs,
// so each button pre-selects the matching role on the sign-up form.
const Home = () => {
    return (
        <div className="home-container">
            <Container className="home-content">
                <Row>
                    <Col>
                        <h1 className="home-title">A Home Away from Home:</h1>
                        <h3>Connecting Au Pairs and Host Families</h3>
                    </Col>
                </Row>
                <Row className="button-row">
                    <Col md={6} className="button-col1">
                        <Button as={Link} to="/register?role=family" variant="light" className="home-button1">Find Au Pair</Button>
                    </Col>
                    <Col md={6} className="button-col2">
                        <Button as={Link} to="/register?role=aupair" variant="info" className="home-button2">Find Host</Button>
                    </Col>
                </Row>
                <Row className="button-row">
                    <Col>
                        <Button as={Link} to="/register" variant="info" className="button-row1">I want to Register</Button>
                    </Col>
                </Row>
            </Container>
        </div>
    )
}

export default Home;
