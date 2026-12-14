import React from "react";
import { Container, Row, Col, Button } from "react-bootstrap";
import { Link } from "react-router-dom";

import "./Home.css";

const Home = () => {
    return (
        <div className="home-container" id="home">
            <Container className="home-content">
                <Row>
                    <Col>
                        <h1 className="home-title">A Home Away from Home:</h1>
                        <h3>Connecting Au Pairs and Host Families</h3>
                    </Col>
                </Row>
                <Row className="button-row">
                    <Col md={6} className="button-col1">
                        <Link to="/aupaircentral/login">
                            <Button variant="light" className="home-button1">Find Au Pair</Button>
                        </Link>
                    </Col>
                    <Col md={6} className="button-col2">
                        <Link to="/aupaircentral/login">
                            <Button variant="info" className="home-button2">Find Host</Button>
                        </Link>
                    </Col>
                </Row>
                <Row className="button-row">
                    <Col className="">
                        <Link to="/aupaircentral/register">
                            <Button variant="info" className="button-row1">I want to Register</Button>
                        </Link>
                    </Col>
                </Row>
            </Container>
        </div>
    )
}

export default Home;