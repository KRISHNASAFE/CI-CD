pipeline {
    agent {
        label 'test-vm-agent'
    }

    options {
        skipDefaultCheckout(true)
        timestamps()
    }

    environment {
        DOCKER_REGISTRY_CREDS = 'DOCKER_REGISTRY_CREDS'
        SONAR_HOST_URL = credentials('sonar-host-url')

        // Automatic Docker image versioning
        IMAGE_TAG = "v${BUILD_NUMBER}"
    }

    stages {

        // ==========================================
        // 1. CHECKOUT
        // ==========================================

        stage('Checkout') {
            steps {
                checkout scm

                echo 'Source code checked out successfully'

                sh '''
                    echo "Current branch:"
                    git branch --show-current

                    echo "Current commit:"
                    git rev-parse HEAD

                    echo "Repository structure:"
                    ls -la
                '''
            }
        }

        // ==========================================
        // 2. CHANGE DETECTION
        // ==========================================

        stage('Detect Application Changes') {
            steps {
                script {

                    def changedFiles = []

                    for (changeSet in currentBuild.changeSets) {
                        for (entry in changeSet.items) {
                            for (file in entry.affectedFiles) {
                                changedFiles.add(file.path)
                            }
                        }
                    }

                    echo "Changed files detected by Jenkins:"

                    changedFiles.each {
                        echo " - ${it}"
                    }

                    def isFirstBuild = currentBuild.previousBuild == null

                    if (isFirstBuild) {

                        echo "First Jenkins build: building both applications"

                        env.BUILD_NODE = 'true'
                        env.BUILD_WEB = 'true'

                    } else {

                        env.BUILD_NODE = changedFiles.any {
                            it.startsWith('node-app/')
                        }.toString()

                        env.BUILD_WEB = changedFiles.any {
                            it.startsWith('multi-app/')
                        }.toString()
                    }

                    echo "================================"
                    echo "NODE APP: ${env.BUILD_NODE}"
                    echo "WEB APP:  ${env.BUILD_WEB}"
                    echo "IMAGE TAG: ${env.IMAGE_TAG}"
                    echo "================================"
                }
            }
        }

        // ==========================================
        // 3. NODE.JS APPLICATION
        // ==========================================

        stage('Build Node.js App') {
            when {
                expression {
                    env.BUILD_NODE == 'true'
                }
            }

            steps {
                dir('node-app') {

                    echo 'Building Node.js application'

                    sh '''
                        npm ci
                        npm run build
                        npm test
                    '''
                }
            }
        }

        // ==========================================
        // 4. NODE.JS SONARQUBE
        // ==========================================

        stage('SonarQube Analysis - Node App') {
            when {
                expression {
                    env.BUILD_NODE == 'true'
                }
            }

            steps {
                dir('node-app') {

                    withCredentials([
                        string(
                            credentialsId: 'SONAR_CREDS',
                            variable: 'SONAR_TOKEN'
                        )
                    ]) {

                        script {
                            def scannerHome = tool 'sonar-scanner'

                            withEnv([
                                "SCANNER_HOME=${scannerHome}"
                            ]) {

                                sh '''
                                    "$SCANNER_HOME/bin/sonar-scanner" \
                                        -Dsonar.projectKey=node-app \
                                        -Dsonar.projectName=node-app \
                                        -Dsonar.sources=. \
                                        -Dsonar.exclusions=node_modules/** \
                                        -Dsonar.nodejs.executable=/usr/bin/node \
                                        -Dsonar.host.url="$SONAR_HOST_URL" \
                                        -Dsonar.token="$SONAR_TOKEN"
                                '''
                            }
                        }
                    }
                }
            }
        }

        // ==========================================
        // 5. NODE.JS DOCKER DEPLOYMENT
        // ==========================================

        stage('Deploy Node.js App') {
            when {
                expression {
                    env.BUILD_NODE == 'true'
                }
            }

            steps {

                withCredentials([
                    usernamePassword(
                        credentialsId: 'DOCKER_REGISTRY_CREDS',
                        usernameVariable: 'DOCKER_USERNAME',
                        passwordVariable: 'DOCKER_PASSWORD'
                    )
                ]) {

                    sh '''
                        echo "Building Node.js Docker image"

                        echo "Image version: ${IMAGE_TAG}"

                        docker build \
                            -t "$DOCKER_USERNAME/node-app:${IMAGE_TAG}" \
                            ./node-app

                        echo "$DOCKER_PASSWORD" | docker login \
                            -u "$DOCKER_USERNAME" \
                            --password-stdin

                        docker push \
                            "$DOCKER_USERNAME/node-app:${IMAGE_TAG}"

                        echo "Node.js image pushed successfully"
                    '''
                }
            }
        }

        // ==========================================
        // 5B. NODE.JS IMAGE SIGNING & VERIFICATION
        // ==========================================

        stage('Sign & Verify Node.js Image') {
            when {
                expression {
                    env.BUILD_NODE == 'true'
                }
            }

            steps {

                withCredentials([
                    usernamePassword(
                        credentialsId: 'DOCKER_REGISTRY_CREDS',
                        usernameVariable: 'DOCKER_USERNAME',
                        passwordVariable: 'DOCKER_PASSWORD'
                    ),
                    file(
                        credentialsId: 'cosign-private-key',
                        variable: 'COSIGN_KEY'
                    ),
		    file (
		    	 credentialsId: 'cosign-public-key',
			 variable: 'COSIGN_PUB'
		    ),
                    string(
                        credentialsId: 'cosign-password',
                        variable: 'COSIGN_PASSWORD'
                    )

                ]) {

                    sh '''
                        IMAGE="$DOCKER_USERNAME/node-app:${IMAGE_TAG}"

                        echo "Signing image: $IMAGE"

                        IMAGE_DIGEST=$(docker inspect \
                            --format='{{index .RepoDigests 0}}' \
                            "$IMAGE")

                        export PATH="/home/test/cosign:$PATH"
                        cosign version

                        cosign sign --yes \
                            --key "${COSIGN_KEY}" \
                            "${IMAGE_DIGEST}"

                        cosign verify \
                            --key "${COSIGN_PUB}" \
                            "${IMAGE_DIGEST}"

                        echo "Node.js image signed and verified"
                    '''
                }
            }
        }

        // ==========================================
        // 6. STATIC WEB APPLICATION
        // ==========================================

        stage('Build Static Web App') {
            when {
                expression {
                    env.BUILD_WEB == 'true'
                }
            }

            steps {

                dir('multi-app') {

                    echo 'Validating Static Web Application'

                    sh '''
                        test -f multiplication-app.html
                        test -f multiplication-app.css
                        test -f multiplication-app.js
                        test -f Dockerfile

                        echo "Static application files verified"
                    '''
                }
            }
        }

        // ==========================================
        // 7. STATIC WEB SONARQUBE
        // ==========================================

        stage('SonarQube Analysis - Web App') {
            when {
                expression {
                    env.BUILD_WEB == 'true'
                }
            }

            steps {

                dir('multi-app') {

                    withCredentials([
                        string(
                            credentialsId: 'SONAR_CREDS',
                            variable: 'SONAR_TOKEN'
                        )
                    ]) {

                        script {
                            def scannerHome = tool 'sonar-scanner'

                            withEnv([
                                "SCANNER_HOME=${scannerHome}"
                            ]) {

                                sh '''
                                    "$SCANNER_HOME/bin/sonar-scanner" \
                                        -Dsonar.projectKey=web-app \
                                        -Dsonar.projectName=web-app \
                                        -Dsonar.sources=. \
                                        -Dsonar.exclusions=Jenkinsfile*,**/*.md \
                                        -Dsonar.host.url="$SONAR_HOST_URL" \
                                        -Dsonar.token="$SONAR_TOKEN"
                                '''
                            }
                        }
                    }
                }
            }
        }

        // ==========================================
        // 8. STATIC WEB DOCKER DEPLOYMENT
        // ==========================================

        stage('Deploy Static Web App') {
            when {
                expression {
                    env.BUILD_WEB == 'true'
                }
            }

            steps {

                withCredentials([
                    usernamePassword(
                        credentialsId: 'DOCKER_REGISTRY_CREDS',
                        usernameVariable: 'DOCKER_USERNAME',
                        passwordVariable: 'DOCKER_PASSWORD'
                    )
                ]) {

                    dir('multi-app') {

                        sh '''
                            echo "Building Static Web Docker image"

                            echo "Image version: ${IMAGE_TAG}"

                            docker build \
                                -t "$DOCKER_USERNAME/webimage:${IMAGE_TAG}" .

                            echo "$DOCKER_PASSWORD" | docker login \
                                -u "$DOCKER_USERNAME" \
                                --password-stdin

                            docker push \
                                "$DOCKER_USERNAME/webimage:${IMAGE_TAG}"

                            echo "Static Web image pushed successfully"
                        '''
                    }
                }
            }
        }

        // ==========================================
        // 8B. STATIC WEB IMAGE SIGNING & VERIFICATION
        // ==========================================

        stage('Sign & Verify Web App Image') {
            when {
                expression {
                    env.BUILD_WEB == 'true'
                }
            }

            steps {

                withCredentials([
                    usernamePassword(
                        credentialsId: 'DOCKER_REGISTRY_CREDS',
                        usernameVariable: 'DOCKER_USERNAME',
                        passwordVariable: 'DOCKER_PASSWORD'
                    ),
                    file(
                        credentialsId: 'cosign-private-key',
                        variable: 'COSIGN_KEY'
                    ),
		    file(
		    	credentialsId: 'cosign-public-key',
		    	variable: 'COSIGN_PUB'
			),
                    string(
                        credentialsId: 'cosign-password',
                        variable: 'COSIGN_PASSWORD'
                    )
                ]) {

                    sh '''
                        IMAGE="$DOCKER_USERNAME/webimage:${IMAGE_TAG}"

                        echo "Signing image: $IMAGE"

                        IMAGE_DIGEST=$(docker inspect \
                            --format='{{index .RepoDigests 0}}' \
                            "$IMAGE")
                        
                        export PATH="/home/test/cosign:$PATH"
                        cosign version

                        cosign sign --yes \
                            --key "${COSIGN_KEY}" \
                            "${IMAGE_DIGEST}"

                        cosign verify \
                            --key "${COSIGN_PUB}" \
                            "${IMAGE_DIGEST}"

                        echo "Static Web image signed and verified"
                    '''
                }
            }
        }
    }

    // ==========================================
    // 9. POST ACTIONS
    // ==========================================

    post {

        always {

            echo 'Cleaning Docker login session'

            sh 'docker logout || true'
        }

        success {
            echo "CI/CD Pipeline executed successfully"
            echo "Docker image version: ${IMAGE_TAG}"
        }

        failure {
            echo 'CI/CD Pipeline failed. Check console output.'
        }
    }
}
