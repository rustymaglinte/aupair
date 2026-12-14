import { Container, Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';

const NotFound = () => {
    return (
        <Container className="page text-center">
            <h1 className="fw-bold">Page not found</h1>
            <p className="text-muted">The page you are looking for does not exist or has moved.</p>
            <Button as={Link} to="/" variant="info">Back to Home</Button>
        </Container>
    )
}

export default NotFound;
