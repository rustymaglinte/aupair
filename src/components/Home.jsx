import { Link } from "react-router";
import styles from "./Home.module.css";

// "Find Au Pair" is for host families and "Find Host" is for au pairs,
// so each button pre-selects the matching role on the sign-up form.
const Home = () => {
    return (
        <section className={styles.hero}>
            <div className={styles.content}>
                <h1 className={styles.title}>A Home Away from Home:</h1>
                <p className={styles.subtitle}>Connecting Au Pairs and Host Families</p>

                <div className={styles.paths}>
                    <Link to="/register?role=family" className={`${styles.button} ${styles.findAuPair}`}>Find Au Pair</Link>
                    <Link to="/register?role=aupair" className={`${styles.button} ${styles.findHost}`}>Find Host</Link>
                </div>

                <Link to="/register" className={`${styles.button} ${styles.register}`}>I want to Register</Link>
            </div>
        </section>
    )
}

export default Home;
