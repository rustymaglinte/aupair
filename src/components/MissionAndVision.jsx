import React from "react";

import { Container, Row, Col } from "react-bootstrap";

import "./MissionAndVision.css";

const MissionAndVision = () => {
    return (
        <div className="mission-container">
            <Container>
                <Row>
                    <Col md={6}>
                        <h2>Our Mission</h2>
                        <p>Our mission is to facilitate meaningful cultural exchanges by connecting au pairs with host families from diverse backgrounds, fostering mutual understanding, and promoting global citizenship.</p>
                    </Col>
                    <Col md={6}>
                        <h2>Our Vision</h2>
                        <p>Our vision is to become the leading platform that bridges hearts and unites people from different cultures, fostering a global community where mutual respect and understanding thrive.</p>
                    </Col>
                </Row>
            </Container>
        </div>
    )
}

export default MissionAndVision;